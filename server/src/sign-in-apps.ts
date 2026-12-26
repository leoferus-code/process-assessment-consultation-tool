// Lets another program in for a person, with the sign-in library's own part for that (decisions D34 and D39). Loaded only when a part asks for it.
// What such a program may see is decided by PACT's own actions, exactly as for the person.
import { cimd } from "@better-auth/cimd";
import { mcp, requireMcpAuth } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { jwt } from "better-auth/plugins";
import type { AppIn, Apps, AppsHow } from "./ports.ts";

const INSIDE = "/api/auth", STEPS = { register: "/oauth2/register", authorize: "/oauth2/authorize", token: "/oauth2/token", revoke: "/oauth2/revoke" };
const ALL = 100_000, MOST_WAITING = 100, DAY = 864e5, NAME = 60;
interface Client { clientId: string; name?: string | null; redirectUris: string[] | string; clientDiscoveryId?: string | null; createdAt: Date }
const listOf = (v: string[] | string): string[] => (Array.isArray(v) ? v : (JSON.parse(v) as string[]));
const plainName = (v: unknown) => (typeof v === "string" ? v.normalize("NFKC").replace(/[^\p{L}\p{N}\p{P} ]/gu, "").trim().slice(0, NAME) : "") || "An app without a name";
// Only a secure site, or a program on the person's own computer. Every other kind of address could be opened by any app that claims it.
export function soundReturn(said: unknown): URL | null { let u: URL; try { u = new URL(String(said)); } catch { return null; } if (typeof said !== "string" || said !== said.trim() || /[\\\s]/.test(said) || u.username || u.password || u.hash) return null; return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) ? u : null; }
// The name of a site only when it is https at its usual door. Anything else is shown whole.
const shortOf = (said: string): string => { const u = soundReturn(said); return !u ? said : u.protocol === "https:" && !u.port ? u.hostname : u.protocol === "http:" ? u.hostname : u.origin; };
const no = (error: string, status = 400) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function openApps(base: BetterAuthOptions, address: string, how: AppsHow, inTurn: <T>(work: () => Promise<T>) => Promise<T>): Promise<Apps> {
  const resource = `${address}${how.at}`;
  const auth = betterAuth({
    ...base, disabledPaths: ["/token"],
    rateLimit: { ...base.rateLimit, customRules: { ...base.rateLimit?.customRules, "/oauth2/token": { window: 60, max: 60 }, "/oauth2/authorize": { window: 60, max: 30 }, "/oauth2/register": { window: 60, max: 10 }, "/oauth2/revoke": { window: 60, max: 30 } } },
    plugins: [...(base.plugins ?? []), jwt({ disableSettingJwtHeader: true, jwt: { issuer: address } }),
      // Gemini needs apps that register themselves. Claude and ChatGPT can describe themselves at their own address.
      mcp({ loginPage: "/", consentPage: "/", resource, scopes: [how.scope, "offline_access"], allowDynamicClientRegistration: true, allowUnauthenticatedClientRegistration: true, clientRegistrationDefaultApplicationType: "infer", accessTokenExpiresIn: 900 }),
      cimd({
        metadataProfile: "mcp-2026-07-28",
        // Only hosts from the list, only over https, and never on to another address. So nobody can use this to reach other machines.
        fetchClientMetadataResource: async (to: string | URL | Request, init?: RequestInit) => { const url = new URL(to instanceof Request ? to.url : to); if (url.protocol !== "https:" || url.port || !how.describedAt.includes(url.hostname)) return new Response(null, { status: 404 }); return (how.fetch ?? fetch)(url.href, { ...init, redirect: "manual" }); },
      })],
  });
  await (await getMigrations(auth.options)).runMigrations();
  const context = await auth.$context, { adapter, internalAdapter } = context, where = (field: string, value: string) => ({ field, value });
  const asIn = (c: Client): AppIn => ({ app: c.clientId, name: plainName(c.name), addresses: listOf(c.redirectUris), returnsTo: [...new Set(listOf(c.redirectUris).map(shortOf))], proven: !!c.clientDiscoveryId });
  const client = (id: string) => adapter.findOne<Client>({ model: "oauthClient", where: [where("clientId", id)] });
  const inside = (request: Request, path: string, more: { method?: string; body?: string; query?: string; type?: string; cookies?: boolean } = {}) => {
    const headers = new Headers(request.headers); if (!more.cookies) headers.delete("cookie"); headers.delete("content-length"); if (more.type) headers.set("content-type", more.type);
    return auth.handler(new Request(`${address}${INSIDE}${path}${more.query ?? ""}`, { method: more.method ?? "POST", headers, ...(more.body === undefined ? {} : { body: more.body }) }));
  };
  // Apps that registered and that nobody ever said yes to are cleaned up. The newest may still be waiting for a person.
  async function roomForOne(): Promise<boolean> {
    // Everyone counts, so no small default limit. And right before one goes, PACT looks once more if somebody said yes to it.
    const said = new Set((await adapter.findMany<{ clientId: string }>({ model: "oauthConsent", limit: ALL })).map(c => c.clientId)), waiting = (await adapter.findMany<Client>({ model: "oauthClient", limit: ALL })).filter(c => !said.has(c.clientId)).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
    const age = (c: Client) => Date.now() - +new Date(c.createdAt), old = waiting.filter((c, n) => age(c) > 7 * DAY || (n < waiting.length - MOST_WAITING + 1 && age(c) > DAY / 24));
    for (const c of old) if (!(await adapter.findOne({ model: "oauthConsent", where: [where("clientId", c.clientId)] }))) await adapter.deleteMany({ model: "oauthClient", where: [where("clientId", c.clientId)] });
    return waiting.length - old.length < MOST_WAITING;
  }
  const guard = requireMcpAuth(auth as never, async (request: Request, claims) => { found.set(request, { sub: String(claims.sub), app: String(claims.azp) }); return new Response(null); }, { resource, issuer: address, requiredScopes: [how.scope] }), found = new WeakMap<Request, { sub: string; app: string }>();

  const papers = new Map<string, Promise<string>>();
  return {
    handle: (step, request) => inTurn(async () => {
      // These two never change while PACT runs. So they are made once, and many apps that look at the same moment all get a whole answer.
      if (step === "about" || step === "address") {
        const make = async () => {
          const r = await auth.handler(new Request(`${address}/.well-known/oauth-${step === "about" ? "authorization-server" : "protected-resource"}`)); if (!r.ok) throw new Error(`The sign-in library answered ${r.status}`);
          const all = (await r.json()) as Record<string, unknown>, at = (path: string) => `${address}${path}`, keep = ["issuer", "scopes_supported", "response_types_supported", "response_modes_supported", "token_endpoint_auth_methods_supported", "token_endpoint_auth_signing_alg_values_supported", "code_challenge_methods_supported", "authorization_response_iss_parameter_supported", "client_id_metadata_document_supported"];
          return JSON.stringify(step === "address" ? all : { ...Object.fromEntries(keep.filter(k => k in all).map(k => [k, all[k]])), grant_types_supported: ["authorization_code", "refresh_token"], authorization_endpoint: at(how.doors.authorize), token_endpoint: at(how.doors.token), registration_endpoint: at(how.doors.register), revocation_endpoint: at(how.doors.revoke) });
        };
        if (!papers.has(step)) papers.set(step, make().catch(e => { papers.delete(step); throw e; }));
        try { return new Response(await papers.get(step)!, { headers: { "content-type": "application/json", "access-control-allow-origin": "*" } }); } catch { return no("temporarily_unavailable", 503); }
      }
      if (step === "authorize") {
        // Every time a person is asked. A yes from before never opens the door by itself, because any site can send a browser here.
        const query = new URL(request.url).searchParams; if ([...query.keys()].some(k => query.getAll(k).length > 1 || /[[\]]/.test(k))) return no("invalid_request"); query.set("prompt", "consent");
        const r = await inside(request, STEPS.authorize, { method: "GET", query: `?${query}`, cookies: true }), to = r.headers.get("location") ?? "";
        return to.startsWith("/?") ? new Response(null, { status: 302, headers: { location: `${how.page}${encodeURIComponent(to.slice(2))}` } }) : r;
      }
      const body = await request.text();
      if (step === "register") {
        let said: Record<string, unknown>; try { said = JSON.parse(body) ?? {}; } catch { return no("invalid_client_metadata"); }
        if (!Array.isArray(said.redirect_uris) || said.redirect_uris.length > 10 || JSON.stringify(said.redirect_uris).length > 4000 || !said.redirect_uris.length || !said.redirect_uris.every(soundReturn)) return no("invalid_redirect_uri");
        if (!(await roomForOne())) return no("temporarily_unavailable", 429);
        // Only what is needed. A picture or a link of its own would help an app to look like another one.
        const clean = { client_name: plainName(said.client_name), redirect_uris: said.redirect_uris, response_types: ["code"], grant_types: ["authorization_code", "refresh_token"], ...(typeof said.token_endpoint_auth_method === "string" ? { token_endpoint_auth_method: said.token_endpoint_auth_method } : {}), ...(typeof said.application_type === "string" ? { application_type: said.application_type } : {}) };
        return inside(request, STEPS.register, { body: JSON.stringify(clean) });
      }
      if (step === "token" && !["authorization_code", "refresh_token"].includes(new URLSearchParams(body).get("grant_type") ?? "")) return no("unsupported_grant_type");
      return inside(request, STEPS[step], { body });
    }),
    look: async app => { const c = await client(app); return c ? asIn(c) : null; },
    answer: (request, { question, yes, code }) => inTurn(async () => {
      if (["client_id", "redirect_uri", "scope", "resource"].some(k => new URLSearchParams(question).getAll(k).length > 1)) return { problem: "old" as const };
      const session = await auth.api.getSession({ headers: request.headers });
      if (!session || (session.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled !== true) return { problem: "old" as const };
      const send = (path: string, body: unknown) => inside(request, path, { body: JSON.stringify(body), type: "application/json", cookies: true });
      if (yes) { const r = await send("/two-factor/verify-totp", { code }); if (!r.ok) return { problem: r.status === 429 ? ("too many" as const) : ("code" as const) }; }
      const r = await send("/oauth2/consent", { accept: yes, oauth_query: question }), to = ((await r.json().catch(() => null)) as { url?: string } | null)?.url;
      return r.ok && to ? { go: to } : { problem: r.status === 429 ? ("too many" as const) : ("old" as const) };
    }),
    async enter(request, work) {
      const shut = () => guard(new Request(resource, { method: "POST" })); // the library's own way to say "sign in first"
      const who = await inTurn(async () => {
        const probe = new Request(resource, { method: "POST", headers: request.headers }), said = await guard(probe), got = found.get(probe);
        if (!got) return said;
        const [yes, user] = await Promise.all([adapter.findOne({ model: "oauthConsent", where: [where("clientId", got.app), where("userId", got.sub)] }), internalAdapter.findUserById(got.sub)]);
        if (!yes || !user || (user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled !== true) return shut();
        return { account: { id: user.id, email: user.email.toLowerCase(), name: user.name, twoStep: true }, app: got.app };
      });
      return who instanceof Response ? who : work(who);
    },
    async list(account) {
      const all = await adapter.findMany<{ clientId: string; userId: string; createdAt: Date }>({ model: "oauthConsent", ...(account ? { where: [where("userId", account)] } : {}), limit: ALL }), out = [];
      for (const c of all) { const app = await client(c.clientId), user = await internalAdapter.findUserById(c.userId); if (app && user) out.push({ ...asIn(app), account: user.id, person: user.name, since: new Date(c.createdAt).toISOString() }); }
      return out;
    },
    cutOff: (app, account) => inTurn(async () => {
      const which = [where("clientId", app), ...(account ? [where("userId", account)] : [])];
      for (const model of ["oauthConsent", "oauthRefreshToken", "oauthAccessToken"]) await adapter.deleteMany({ model, where: which });
      if (!account) await adapter.deleteMany({ model: "oauthClient", where: [where("clientId", app)] });
    }),
  };
}

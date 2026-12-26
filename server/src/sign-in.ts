// The one place that knows the sign-in library (decision D39). It answers who a person is. What they may see is decided in actions.ts.
import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { twoFactor } from "better-auth/plugins";
import type { Account, Apps, AppsHow, Identity } from "./ports.ts";

export interface SignInSettings {
  raw: unknown; // the host's own database: a D1 binding, or SQLite in Node.js
  secret: string;
  address: string; // where this copy lives, such as https://pact.example.com
  callerHeader: string; // the header in which the host itself writes the caller's address. It must overwrite whatever the caller sent.
  oneConnection?: boolean; // true for SQLite, where everything shares one connection
}
// The library's work with a shared SQLite connection, one piece at a time. It holds a transaction open while it scrambles a password.
function queue(on: boolean) {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => { if (!on) return work(); const mine = last.then(work, work); last = mine.catch(() => {}); return mine; };
}
export const SHORTEST_PASSWORD = 12;
// The few pages PACT uses. Everything else the library offers stays shut.
const OPEN = new Set(["/sign-in/email", "/sign-out", "/change-password", "/two-factor/enable", "/two-factor/disable", "/two-factor/verify-totp", "/two-factor/verify-backup-code", "/two-factor/generate-backup-codes"]);

export async function signIn(settings: SignInSettings): Promise<Identity> {
  if (settings.secret.length < 32) throw new Error("The sign-in secret must be at least 32 letters long.");
  const secure = settings.address.startsWith("https://");
  if (!secure && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(settings.address)) throw new Error("PACT needs a secure address that starts with https. Only this computer itself can go without.");
  const make = (signUp: boolean) => betterAuth(options(signUp)), options = (signUp: boolean) => ({
    database: settings.raw as never, secret: settings.secret, baseURL: settings.address, basePath: "/api/auth", trustedOrigins: [settings.address], telemetry: { enabled: false }, logger: { level: "error" },
    emailAndPassword: { enabled: true, minPasswordLength: SHORTEST_PASSWORD, disableSignUp: !signUp, autoSignIn: false },
    // Kept in the database, because a cloud host has many short-lived copies of the program and each would count by itself.
    rateLimit: { enabled: true, storage: "database", window: 60, max: 60, customRules: { "/sign-in/email": { window: 60, max: 5 }, "/two-factor/verify-totp": { window: 60, max: 5 }, "/two-factor/verify-backup-code": { window: 60, max: 5 } } },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 }, // 12 hours. No copy in the cookie, so signing out works at once.
    advanced: { useSecureCookies: secure, ipAddress: { ipAddressHeaders: [settings.callerHeader] } },
    plugins: [twoFactor({ issuer: "PACT" })],
  }) satisfies BetterAuthOptions;
  const inTurn = queue(settings.oneConnection === true);
  const shut = make(false), inside = make(true);
  await (await getMigrations(shut.options)).runMigrations();
  let apps: Promise<Apps> | null = null;

  return {
    async whoIs(headers): Promise<Account | null> {
      const found = await shut.api.getSession({ headers });
      return found ? { id: found.user.id, email: found.user.email.toLowerCase(), name: found.user.name, twoStep: (found.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled === true } : null;
    },
    handle: request => inTurn(async () => {
      const path = new URL(request.url).pathname.replace(/^\/api\/auth/, "");
      if (request.method !== "POST" || !OPEN.has(path)) return Response.json({ error: "PACT doesn't have this page." }, { status: 404 });
      let body: Record<string, unknown>;
      try { body = JSON.parse((await request.text()) || "{}") ?? {}; } catch { body = {}; }
      delete body.trustDevice; // every sign-in takes two steps, on every device
      if (path === "/change-password") body.revokeOtherSessions = true;
      const before = path === "/two-factor/verify-totp" ? await shut.api.getSession({ headers: request.headers }) : null;
      const answer = await shut.handler(new Request(request.url, { method: "POST", headers: request.headers, body: JSON.stringify(body) }));
      // Two-step was just turned on. Anyone who got in with only the password is signed out.
      if (answer.ok && before && !(before.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled) {
        const { internalAdapter } = await shut.$context, fresh = answer.headers.getSetCookie().map(c => c.split(";")[0]!).join("; "), now = fresh ? await shut.api.getSession({ headers: new Headers({ cookie: fresh }) }) : null;
        for (const s of await internalAdapter.listSessions(before.user.id)) if (s.token !== now?.session.token) await internalAdapter.deleteSession(s.token);
      }
      // Someone who signed in with only the password, at the very moment two-step was turned on, is signed out too.
      if (answer.ok && path === "/sign-in/email" && !((await answer.clone().json().catch(() => null)) as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        const cookie = answer.headers.getSetCookie().map(c => c.split(";")[0]!).join("; "), found = await shut.api.getSession({ headers: new Headers({ cookie }) }), { internalAdapter } = await shut.$context;
        if (found && ((await internalAdapter.findUserById(found.user.id)) as { twoFactorEnabled?: boolean | null } | null)?.twoFactorEnabled) { await internalAdapter.deleteSession(found.session.token); return Response.json({ error: "Please sign in again." }, { status: 401 }); }
      }
      return answer;
    }),
    // Its own file, loaded only when a part asks. A start that fails is tried again the next time.
    apps: (how: AppsHow) => (apps ??= inTurn(async () => (await import("./sign-in-apps.ts")).openApps(options(false), settings.address, how, inTurn)).catch(e => { apps = null; throw e; })),
    async known(accounts) { const { internalAdapter } = await shut.$context, out: string[] = []; for (const id of accounts) if (await internalAdapter.findUserById(id)) out.push(id); return out; },
    create: ({ email, name, password }) => inTurn(async () => {
      if (password.length < SHORTEST_PASSWORD || password.length > 128) throw new Error(`Choose a password of ${SHORTEST_PASSWORD} to 128 letters.`);
      // For an email it already knows, the library answers as if all went well, with a made-up id. So look before, and check after.
      const { internalAdapter } = await inside.$context, known = async () => (await internalAdapter.findUserByEmail(email.toLowerCase()))?.user.id;
      if (await known()) throw new Error("This email already has an account");
      const { id } = (await inside.api.signUpEmail({ body: { email: email.toLowerCase(), name, password } })).user;
      if ((await known()) !== id) throw new Error("This email already has an account");
      return id;
    }),
  };
}

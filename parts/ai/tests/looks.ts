// What the AI part brings to the break test: the pretend AI connected, both projects open to it, and one AI app let in by the owner through the real doors.
import { phoneCode, phones } from "../../../server/tests/door.ts";
import { NO_HELPED } from "../read.ts";
import { has } from "../../../server/tests/needs.ts";
import type { Looks } from "../../../server/tests/looks.ts";

const HERE = "https://pact.example.com", BACK = "https://claude.ai/api/mcp/auth_callback", VERIFIER = "v".repeat(50), json = { "content-type": "application/json" };
const base64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const says = (method: string, params: object = {}) => JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), NO_KEY = { ...json, accept: "application/json, text/event-stream" };

// What a tool said, out of the answer of the door.
const told = (body: any): { text: string; body: any } => { const line = /^data: (.*)$/m.exec(String(body?.text))?.[1], text = String(line ? JSON.parse(line).result?.content?.[0]?.text : ""); try { return { text, body: JSON.parse(text) }; } catch { return { text, body: null }; } };
// An app gets a "no" as words inside a good answer. These are all of them.
const NO = ["This isn't working right now. Everything else in PACT is fine.", "PACT can't find this, or you may not open it with an AI app. Use list_projects to see what is open.", '{"nothing":"This isn\'t part of this project, or it is switched off."}'], CLOSED = "No project here is open to AI apps. The owner of a project can allow it in PACT, under Setup, on the page AI helper.", SLOW = "PACT couldn't answer in time, so there is no answer, not even a part of it. Ask again in a moment.";
// While a part that saved something of a project is broken or gone, no text leaves with names off, and PACT says so.
const KEEPERS = ["plan", "calendar", "coaching", "findings", "followup", "review", "diary"], UNSURE = /^(?:PACT can't look for names right now, because a part of it isn't working\. So nothing goes to an AI\.|The part [A-Z][a-z]+ isn't here, so PACT can't know the names that were typed in it\. Put it back, or allow names\.)$/;
const LEFT_OUT = /^\d+ (?:task is|tasks are) left out, because PACT can't tell right now which results (?:it rests|they rest) on\.$/, same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Is this change all right, while another part is broken?
const mcp: NonNullable<Looks["differ"]>[string] = (now, was, broken) => {
  const a = told(now), b = told(was); if (a.text === CLOSED) return broken("ai"); if (UNSURE.test(a.text)) return KEEPERS.some(broken); if ([...NO, SLOW].includes(a.text)) return ["ai", "themes", "scores", "two-sides", "plan", "findings", "followup"].some(broken);
  // The list of projects still comes, and a name that can't be looked at stays here.
  if (Array.isArray(a.body?.projects) && Array.isArray(b.body?.projects)) return KEEPERS.some(broken) && a.body.projects.length === b.body.projects.length && a.body.projects.every((x: any, n: number) => { const y = b.body.projects[n]; return same(x, y) || same(x, { ...y, name: "[text held back]" }); });
  // Plans hold what three parts know. While one of them is broken, a task may be gone or say less about itself, and the answer says so in words.
  if (!a.body?.plans || !b.body?.plans || !(broken("findings") || broken("followup") || broken("coaching"))) return false;
  const { plans, otherTasksOfThisPerson: mine = [], notShown, helped, ...rest } = a.body, { plans: P, otherTasksOfThisPerson: M = [], notShown: _n, helped: _h, ...more } = b.body, bare = ({ goalReached: _g, change: _c, closed: _d, ...t }: any) => t, had = new Set([...P.flatMap((p: any) => p.tasks), ...M].flatMap((t: any) => [JSON.stringify(t), ...(helped ? [JSON.stringify(bare(t))] : [])]));
  return same(rest, more) && (notShown === undefined || LEFT_OUT.test(notShown)) && (helped === undefined || helped === NO_HELPED) && [...plans.flatMap((p: any) => p.tasks), ...mine].every((t: any) => had.has(JSON.stringify(t))) && (notShown !== undefined || plans.flatMap((p: any) => p.tasks).length + mine.length === P.flatMap((p: any) => p.tasks).length + M.length);
};

export default {
  async fill({ ok, door, people, project, scored, closed }) {
    const owner = people.owner!; await ok("ai.connect", { provider: "pretend", model: "pretend", most: 100_000 }, owner); await ok("ai.appsHost", { host: "app.example.com", on: true }, owner); await ok("ai.limits", { each: 100_000 }, owner); await ok("ai.appsOn", { understood: true }, owner);
    for (const p of [project, scored]) await ok("ai.allow", { project: p, use: true, apps: true, names: p === project, comments: true, appNames: p === project, appComments: true }, owner);
    const saved = async (observation: string) => (has("findings") ? (await ok("findings.save", { collection: closed, observation }, owner)).finding as string : null), finding = await saved("SECRET too slow"); await saved("SECRET Λόγια"); // in other letters than Latin, so AI can't help with it
    const go = (path: string, init: RequestInit = {}) => door(new Request(`${HERE}${path}`, init)), form = (fields: Record<string, string>) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields).toString() });
    const { client_id } = await (await go("/ai/register", { method: "POST", headers: json, body: JSON.stringify({ client_name: "Claude", redirect_uris: [BACK], token_endpoint_auth_method: "none" }) })).json() as { client_id: string };
    const asked = { response_type: "code", client_id, code_challenge: base64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(VERIFIER))), code_challenge_method: "S256", redirect_uri: BACK, state: "s", scope: "pact:read offline_access", resource: `${HERE}/ai/mcp` };
    const question = decodeURIComponent((await go(`/ai/authorize?${new URLSearchParams(asked)}`, { headers: { cookie: owner } })).headers.get("location")!.split("/ask/")[1]!);
    const yes = await (await go("/ai/answer", { method: "POST", headers: { ...json, origin: HERE, cookie: owner }, body: JSON.stringify({ question, yes: true, code: await phoneCode(phones.get(owner)!) }) })).json() as { go: string };
    const { access_token } = await (await go("/ai/token", form({ grant_type: "authorization_code", client_id, code: new URL(yes.go).searchParams.get("code")!, redirect_uri: BACK, code_verifier: VERIFIER, resource: `${HERE}/ai/mcp` }))).json() as { access_token: string };
    return { key: access_token, question, finding };
  },
  reads: w => [["ai.copy", {}], ["ai.example", {}], ["ai.mine", {}], ["ai.appAsks", { question: w.made.ai.question }], ...[w.project, w.scored].map((project): [string, object] => ["ai.project", { project }]), ...(has("findings") ? [[w.project, w.done], [w.scored, w.closed]] : []).map(([project, collection]): [string, object] => ["ai.can", { project, collection }]),
    ...(w.made.ai.finding ? [["ai.look", { project: w.scored, use: "explain", collection: w.closed, finding: w.made.ai.finding }] as [string, object]] : []),
    ...(has("themes") ? [[w.project, w.done], [w.project, w.waiting], [w.project, w.early], [w.scored, w.closed], [w.scored, w.open]] : []).map(([project, collection]): [string, object] => ["ai.look", { project, use: "themes", collection }])],
  doors(w) {
    const key = { ...NO_KEY, authorization: `Bearer ${w.made.ai.key}` }, tool = (name: string, more: object) => ({ method: "POST", path: "/ai/mcp", headers: key, body: says("tools/call", { name, arguments: more }) });
    return [{ path: "/.well-known/oauth-authorization-server" }, { path: "/.well-known/oauth-protected-resource" }, { path: "/.well-known/oauth-protected-resource/ai/mcp" },
      { method: "POST", path: "/ai/mcp", headers: key, body: says("tools/list") }, tool("list_projects", {}), tool("read_themes", { project: w.scored, round: w.closed }), tool("read_group_results", { project: w.scored, round: w.open }), tool("read_plans", { project: w.project }),
      { method: "POST", path: "/ai/mcp", headers: NO_KEY, body: says("tools/list") }, { method: "POST", path: "/ai/mcp", headers: { ...key, authorization: "Bearer not-a-key" }, body: says("tools/list") },
      // Without PACT's own page around it, nobody gets an answer here.
      { method: "POST", path: "/ai/answer", headers: json, body: JSON.stringify({ question: w.made.ai.question, yes: true, code: "123456" }) }];
  },
  changes: {
    ...(has("findings") ? {} : { "ai.can": "Without the part for findings there is nothing to say something about" }),
    "ai.ask": "Asks the AI, counts one request and leaves a line in the log", "ai.models": "Asks the AI service for its list", "POST /ai/register": "Signs up an app, with a new id each time", "GET /ai/authorize": "Always sends the browser on", "POST /ai/token": "Gives a new key each time", "POST /ai/revoke": "Takes a key back, and says nothing", "POST /ai/answer": "Takes the yes or no of a person, and only a few times a minute",
  },
  leans: ["findings", "themes", "plan", "followup", "coaching"],
  differ: { ...Object.fromEntries(Array.from({ length: 99 }, (_, n) => [`door:ai:POST:/ai/mcp#${n}`, mcp])),
    "ai.look": (now, was, broken) => KEEPERS.some(broken) && now?.why === "unsure" && UNSURE.test(now.say) && now.data === JSON.stringify({ job: JSON.parse(was.data).job, facts: [] }) && now.instruction === was.instruction && now.to === was.to,
    // Each reason is the one from before, or says that a part is missing. One may only be gone while a part that finds things by itself is broken.
    "ai.can": (now, was, broken) => typeof now?.not === "object" && now.not !== null && Object.entries(now.not as Record<string, { why: string; say: string }>).every(([id, x]) => same(x, was.not[id]) || (KEEPERS.some(broken) && x?.why === "unsure" && UNSURE.test(x.say) && Object.keys(x).length === 2)) && (["two-sides", "scores"].some(broken) || Object.keys(was.not).every(id => Object.hasOwn(now.not, id))),
    // How many projects an app could read now. A broken AI part is on in none.
    "ai.appAsks": (now, was, broken) => broken("ai") && now?.open === 0 && same({ ...now, open: 0 }, { ...was, open: 0 }) }, // every look at this door, by its place in the whole list
  logs: [/^An AI app read: themes$/, /^An AI app read: group results$/, /^An AI app read: plans and tasks$/],
  damage: ["UPDATE ai_copy SET hosts = '[', most = 0"],
} satisfies Looks;

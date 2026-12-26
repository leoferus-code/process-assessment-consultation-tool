// The AI part on the server: the connection of the client's own AI, the questions to it, and the door for AI apps.
// It only explains and suggests. Nothing in here can change a result, a rule or an order, release anything, or send something to a person.
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { groupMinimum, Shapes } from "../../engine/src/index.ts";
import type { Template } from "../../engine/src/index.ts";
import { action, Changed, hasRights, NotForYou, PartBroken, ratingsFor } from "../../server/src/part.ts";
import type { Account, AppIn, Apps, Base, Door, Input, PartServer } from "../../server/src/part.ts";
import { cleanAddress } from "./address.ts";
import { APPS, appOf, DESCRIBES, isLocal, mayConnect, samePlace, siteOf } from "./apps.ts";
import { commentFacts, factsOf, fromList, mapFacts, taskFacts } from "./facts.ts";
import type { FindingLike } from "./facts.ts";
import { ask, logLine, models, prepare, preview, SAMPLE, STAYS, staysHere, USE_NAMES } from "./gate.ts";
import type { Chosen, Fact, Prepared, Stays, Use } from "./gate.ts";
import { cleanKey, purposeOf } from "./key.ts";
import { AiTrouble, REASONS } from "./providers/shape.ts";
import { provider, PROVIDERS } from "./providers/list.ts";
import { kitTexts, rolesOf } from "./names.ts";
import { fixed, HELD, together, wayOut } from "./out.ts";
import type { Known, Ready } from "./out.ts";
import { heldBack, INSTRUCTIONS, maybe, runTool, TOOLS, UNKNOWN } from "./read.ts";
import type { Rests, Rules } from "./read.ts";

const { words, text, yes, whole, list, group, oneOf } = Shapes;
const AT = "/ai/mcp", DOORS = { authorize: "/ai/authorize", token: "/ai/token", register: "/ai/register", revoke: "/ai/revoke" };
const MOST = 200, EACH = 300, LONG = 85;
interface Copy { provider: string | null; address: string | null; model: string | null; key: string | null; most: number; apps: number; each: number; hosts: string; revision: number; turn: number; app_turn: number }
const NOTHING: Copy = { provider: null, address: null, model: null, key: null, most: MOST, apps: 0, each: EACH, hosts: "[]", revision: 0, turn: 0, app_turn: 0 };
interface Allowed { use: boolean; names: boolean; comments: boolean; apps: boolean; appNames: boolean; appComments: boolean } // the first three are for AI inside PACT, the others for AI apps
// A yes for names or comments was for the AI that was there then. For another AI of that kind it is asked again, and the other kind keeps its own yes.
// "again" remembers that somebody had said yes, and "turn" counts the changes, so a page that is still open can't say yes to an AI it doesn't show.
type Kind = "inside" | "apps";
const OF: Record<Kind, { names: string; comments: string; again: string; turn: string; note: string }> = {
  inside: { names: "names", comments: "comments", again: "again", turn: "turn", note: "Switched off names and comments for AI inside PACT, because another AI was connected" },
  apps: { names: "app_names", comments: "app_comments", again: "app_again", turn: "app_turn", note: "Switched off names and comments for AI apps, because AI apps were let in again" },
};
const askAgain = (k: Kind) => { const f = OF[k]; return [{ sql: `UPDATE ai_allowed SET ${f.names} = 0, ${f.comments} = 0, ${f.again} = 1 WHERE ${f.names} = 1 OR ${f.comments} = 1` }, { sql: `UPDATE ai_copy SET ${f.turn} = COALESCE(${f.turn}, 0) + 1 WHERE project = ''` }]; };

export default {
  tables: {
    steps: [[
      // One line for the whole copy. "project" is empty, so none of it is ever in a backup.
      "CREATE TABLE ai_copy (project TEXT NOT NULL PRIMARY KEY, provider TEXT, address TEXT, model TEXT, key TEXT, most INTEGER, apps INTEGER, each INTEGER, hosts TEXT, revision INTEGER, turn INTEGER, app_turn INTEGER)",
      "CREATE TABLE ai_allowed (project TEXT NOT NULL PRIMARY KEY, use INTEGER, names INTEGER, comments INTEGER, again INTEGER, apps INTEGER, app_names INTEGER, app_comments INTEGER, app_again INTEGER)",
      "CREATE TABLE ai_count (project TEXT NOT NULL, month TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (month, who))",
      "CREATE TABLE ai_waiting (project TEXT NOT NULL, host TEXT NOT NULL, who TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (host, who))",
      "CREATE TABLE ai_knows (project TEXT NOT NULL, part TEXT NOT NULL PRIMARY KEY)", // the parts that gave names once. If one of them can't now, names may be missing
      "CREATE TABLE ai_codes (project TEXT NOT NULL, code TEXT NOT NULL PRIMARY KEY, at TEXT NOT NULL)",
    ]],
    // A project that is brought back somewhere else starts with everything off. Another copy may use another AI.
    own: { ai_copy: { leaveOut: ["*"] }, ai_allowed: { leaveOut: ["*"] }, ai_count: { leaveOut: ["*"] }, ai_waiting: { leaveOut: ["*"] }, ai_codes: { leaveOut: ["*"] }, ai_knows: { leaveOut: ["*"] } },
  },
  open(base: Base) {
    const { db, records, keeperOnly, signedIn, may, refuse, notForYou, hush, address: here } = base;
    const local = base.ownServer, online = () => "address" in cleanAddress(here, false) && !new URL(here).port;
    const copy = async (): Promise<Copy> => ({ ...NOTHING, ...Object.fromEntries(Object.entries((await db.all<Copy>("SELECT * FROM ai_copy WHERE project = ''"))[0] ?? {}).filter(([, v]) => v !== null)) });
    // Changes only what is named. What somebody else changed at the same moment stays as they left it.
    // "seen": the line as it was read. When it changed since then, nothing is saved. So a key that was just deleted never comes back.
    async function save(what: Partial<Omit<Copy, "revision" | "turn" | "app_turn">>, seen?: Copy, more: { sql: string }[] = []): Promise<void> {
      const fields = Object.entries(what), first = { sql: "INSERT INTO ai_copy (project, revision) VALUES ('', 0) ON CONFLICT (project) DO NOTHING" };
      const done = await db.batch([first, { sql: `UPDATE ai_copy SET ${fields.map(([f]) => `${f} = ?`).join(", ")}, revision = COALESCE(revision, 0) + 1 WHERE project = ''${seen ? " AND COALESCE(revision, 0) = ?" : ""}`, values: [...fields.map(([, v]) => v), ...(seen ? [seen.revision] : [])] }, ...more]);
      if (!done[1]) throw new Changed();
    }
    const allowed = async (project: string): Promise<Allowed> => { const [a] = await db.all<Record<string, number | null>>("SELECT * FROM ai_allowed WHERE project = ?", [project]); return { use: a?.use === 1, names: a?.names === 1, comments: a?.comments === 1, apps: a?.apps === 1, appNames: a?.app_names === 1, appComments: a?.app_comments === 1 }; };
    // Saves a new connection, and takes back every yes for names and comments that was given for the one before. Each project's log says so.
    async function newAi(me: Account, kind: Kind, what: Parameters<typeof save>[0], seen: Copy): Promise<void> {
      const f = OF[kind], had = await db.all<{ project: string }>(`SELECT project FROM ai_allowed WHERE ${f.names} = 1 OR ${f.comments} = 1`);
      await save(what, seen, askAgain(kind)); for (const x of had) await base.note(me, x.project, f.note);
    }
    const month = () => base.time().slice(0, 7), used = async (who: string) => (await db.all<{ n: number }>("SELECT n FROM ai_count WHERE month = ? AND who = ?", [month(), who]))[0]?.n ?? 0;
    // Counted before anything is sent, and in one step. So many at once can't go past the limit together.
    async function count(who: string, most: number): Promise<boolean> { const [n] = await db.batch([{ sql: "INSERT INTO ai_count (project, month, who, n) SELECT '', ?, ?, 1 WHERE ? > 0 ON CONFLICT (month, who) DO UPDATE SET n = n + 1 WHERE n < ?", values: [month(), who, most, most] }]); return !!n; }
    // After a restore, somebody may be on the list without any rights. For AI that person is nobody, so not even the project's name shows.
    const memberOf = async (me: Account, project: string) => { const m = await base.memberOf(me, project); return hasRights(m) ? m : notForYou(); };
    // The one list of names that PACT knows in a project. The base's own come first: people, members, invitations, what a round is about, and names typed at a request or an action. Then every part adds its own.
    // Null: a part that knows names doesn't answer right now. Then a name could be missing from the list, so no text at all may leave.
    async function namesOf(project: string): Promise<string[] | null> {
      const own = (await Promise.all([ // one by one, because D1 puts no more than five questions together
        "SELECT name FROM people WHERE project = ?", "SELECT email AS name FROM people WHERE project = ?", "SELECT email AS name FROM members WHERE project = ?", "SELECT email AS name FROM invitations WHERE project = ?", "SELECT json_extract(details, '$.subject') AS name FROM collections WHERE project = ?",
        "SELECT json_extract(body, '$.owner') AS name FROM notes WHERE project = ?", "SELECT json_extract(body, '$.reviewer') AS name FROM notes WHERE project = ?", "SELECT json_extract(r.details, '$.owner') AS name FROM requests r JOIN forms f ON f.id = r.form JOIN collections c ON c.id = f.collection WHERE c.project = ?",
      ].map(sql => db.all<{ name: string | null }>(sql, [project])))).flat();
      let sure = true; const got = await base.askAll<{ part: string; names: string[] }>("names.known", { project }, { seconds: 10, missed: () => { sure = false; } }), good = got.filter(x => x && typeof x.part === "string" && Array.isArray(x.names) && x.names.every(n => typeof n === "string")), known = (await db.all<{ part: string }>("SELECT part FROM ai_knows")).map(x => x.part), here = new Set(good.map(x => x.part));
      if (!sure || good.length < got.length || known.some(p => !here.has(p))) return null;
      const fresh = [...here].filter(p => !known.includes(p)); if (fresh.length) await db.batch(fresh.map(p => ({ sql: "INSERT INTO ai_knows (project, part) VALUES ('', ?) ON CONFLICT (part) DO NOTHING", values: [p] })));
      return [...new Set([...own.map(x => x.name), ...good.flatMap(x => x.names)].filter((x): x is string => typeof x === "string" && x.trim() !== ""))];
    }
    const knownOf = async (project: string, names: boolean, kit: Template): Promise<Known> => ({ names, people: names ? [] : await namesOf(project), roles: rolesOf(kit), words: ownWords(kit), kit: kitTexts(kit) });
    const ownWords = (kit: Template) => JSON.stringify([kit.items, kit.sections, kit.scales, kit.organization, kit.rules, kit.terms]);
    const keyOf = async (c: Copy) => (c.key && c.provider ? await base.unseal(purposeOf(c.provider, c.address), c.key).catch(() => null) : null);
    const way = { fetch: (to: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => fetch(to, init), seconds: 75 };
    // An AI that fails is never a fault of PACT. It says why, in plain words.
    const plainly = async <T>(work: Promise<T>): Promise<T> => { try { return await work; } catch (e) { if (e instanceof AiTrouble) return refuse(e.message); throw e; } };
    const chosen = async (c: Copy): Promise<Chosen> => {
      if (!c.provider || !c.model) return refuse("No AI is connected to this PACT.");
      const key = await keyOf(c); if (c.key && !key) refuse("PACT can't open the saved key any more. The person who runs this PACT has to connect the AI again.");
      return { provider: c.provider, key, address: c.address, model: c.model, own: local };
    };
    const given = (i: Input): { provider: string; key: string | null; address: string | null } => {
      const p = provider(i.provider) ?? refuse("PACT doesn't know this AI."), key = i.key ? cleanKey(i.key) ?? refuse("This doesn't look like a key. Copy it again, all of it, without spaces inside.") : null;
      if (!key && p.needs.some(n => n.id === "key" && n.needed)) refuse("Paste the key first.");
      let address: string | null = null;
      if (p.needs.some(n => n.id === "address")) { const a = cleanAddress(i.address ?? "", local); if ("problem" in a) return refuse(a.problem); address = a.address; }
      return { provider: p.id, key, address };
    };

    // An answer that came too late is never a smaller answer. Then nothing goes out, and PACT says why.
    const inTime = async <T>(ask: (wait: { seconds: number; late(): void }) => Promise<T>): Promise<T> => { let late = false; const got = await ask({ seconds: 10, late: () => { late = true; } }); if (late) throw new PartBroken(true); return got; };
    // ---------- Facts for a question ----------
    // Who wrote which comment. The list that people read doesn't say so, on purpose. This uses the same fingerprint, and gives each person a mark that means nothing.
    // When the fingerprint is ever made in another way, nobody is found, and then no comment leaves.
    async function writersOf(collection: string, kit: Template): Promise<Map<string, string>> {
      const forms = await db.all<{ id: string; person: string | null }>("SELECT id, person FROM forms WHERE collection = ? AND state <> 'draft'", [collection]), marks = new Map<string, string>(), out = new Map<string, string>();
      for (const f of forms) { const who = f.person ?? f.id, mark = marks.get(who) ?? `writer ${marks.size + 1}`; marks.set(who, mark); for (const q of kit.items ?? []) if (q.type === "text") out.set(await base.fingerprint(`${f.id} ${q.id}`), mark); }
      return out;
    }
    interface Asked { use: Use; project: string; collection?: string; finding?: string; columns?: string[] }
    async function gather(me: Account, i: Asked): Promise<{ facts: Fact[]; kit: Template; smallest: number }> {
      const project = i.project, kit = await records.template(project), round = i.collection ? await hush(records.collection(i.collection)) : null;
      if (round && round.project !== project) notForYou();
      const of = async (k: Template) => groupMinimum(round ? await base.strictest(round, k) : k);
      if (i.use === "map") { await may(me, project, "setup"); const columns = [...new Set((i.columns ?? []).map(c => c.trim()).map(c => (c.length > 300 ? c.slice(0, 300).replace(/\S+$/, "") : c)).filter(Boolean))].slice(0, 200); if (!columns.length) refuse("Paste the questions of the other survey first, one on each line."); return { facts: mapFacts(columns, kit), kit, smallest: await of(kit) }; }
      if (i.use === "themes") { if (!round) return refuse("Choose a round first."); return { facts: commentFacts(await base.act(me, "comments.read", { collection: round.id }), await writersOf(round.id, round.kit), round.released !== null && !round.stopped), kit, smallest: await of(round.kit) }; }
      // A finding: from the part for findings, or one that somebody wrote down in a round. Both ask first if this person may see it.
      if (!i.finding) return refuse("Choose a finding first.");
      const short = await inTime(w => base.ask<FindingLike>("findings.one", { me, project, finding: i.finding }, w)), at = short?.collection ?? round?.id;
      let f = short;
      // The short form has no numbers. The list does, and it asks again if this person may see it.
      if (short && at) f = fromList((await maybe(base.act<{ findings: { id: string }[] }>(me, "findings.list", { collection: at })))?.findings?.find(x => x.id === i.finding)) ?? short;
      if (!f && round) f = ((await base.act<{ findings: FindingLike[] }>(me, "coaching.read", { collection: round.id })).findings ?? []).find(x => x.id === i.finding) ?? null;
      if (!f || typeof f !== "object") return notForYou();
      const from = at ? await hush(records.collection(at)) : null; if (from?.kit.comparison && typeof f.evidence === "object" && f.evidence?.sides?.length && !(await ratingsFor(base, me, from))) return notForYou();
      const ready = i.use === "step" ? (((kit.modules ?? []).find(m => m.id === "plan")?.settings as { library?: { id: string; text: string }[] } | undefined)?.library ?? []).slice(0, 40) : [];
      return { facts: [...factsOf(f, from?.kit ?? kit, { personal: !!from?.kit.comparison, released: !!from?.released && !from.stopped }), ...taskFacts(ready)], kit, smallest: await of(kit) };
    }
    // Who may ask is decided before anything else: whoever may see what the question is about.
    const mayAsk = async (who: Account | null, i: Input) => { const { me, project } = await inProject(who, i); return { me, project, got: await gather(me, i as unknown as Asked) }; };
    async function prepared({ facts, kit, smallest }: Awaited<ReturnType<typeof gather>>, i: Asked, room: number): Promise<{ p: Prepared; a: Allowed }> {
      const a = await allowed(i.project);
      return { p: prepare(i.use, facts, { switches: { names: a.names, comments: a.comments }, ...await knownOf(i.project, a.names, kit), smallest, room }), a };
    }
    // Why there is nothing to send. Whoever gets here may see the result itself, so they may know the reason.
    const nothing = (p: Prepared): never => refuse(p.letters ? `There is not enough left to send. ${p.letters} ${p.letters === 1 ? "text was" : "texts were"} held back. ${STAYS.letters}` : STAYS[p.why ?? "nothing"]);
    const question = group({ "project!": words, "use!": oneOf(...USE_NAMES), collection: text, finding: text, columns: list(text) });
    const inProject = async (who: Account | null, i: Input) => { const me = signedIn(who), m = await memberOf(me, i.project); return { me, m, project: i.project as string }; };

    // Where something for AI is still switched on. The person who runs this PACT sees the names of their own projects, and a number for the others.
    async function stillOn(me: Account): Promise<{ projects: (Allowed & { project: string; name: string })[]; others: number }> {
      const rows = await db.all<{ project: string; name: string }>("SELECT a.project, p.name FROM ai_allowed a JOIN projects p ON p.id = a.project WHERE 1 IN (a.use, a.names, a.comments, a.apps, a.app_names, a.app_comments) ORDER BY p.created"), out: (Allowed & { project: string; name: string })[] = [];
      for (const x of rows) if (await maybe(memberOf(me, x.project))) out.push({ project: x.project, name: x.name, ...(await allowed(x.project)) });
      return { projects: out, others: rows.length - out.length };
    }

    // ---------- AI apps ----------
    let started: Promise<Apps> | null = null;
    const apps = () => (started ??= base.apps({ at: AT, scope: "pact:read", doors: DOORS, page: `${here}/#/copy/ai-app/ask/`, describedAt: DESCRIBES }).catch(e => { started = null; throw e; }));
    const extra = (c: Copy): string[] => JSON.parse(c.hosts), trusted = (c: Copy, app: AppIn) => mayConnect(app.addresses, extra(c));
    // Who it really is: the whole address it sends people back to. The name it gives itself is shown as what it says, never as a fact.
    const describe = (app: AppIn) => ({ app: app.app, name: appOf(app.addresses)?.name ?? null, says: app.name, hosts: app.returnsTo, here: app.addresses.length > 0 && app.addresses.every(isLocal), proven: app.proven });
    const clientOf = (question: string): string => { const ids = new URLSearchParams(question).getAll("client_id"); return ids.length === 1 ? ids[0]! : ""; };
    // The sites that wait for the owner. Each person can put a few there, and the newest of every person comes first. So nobody can fill the list for the others.
    const PER_PERSON = 3, SHOWN = 10;
    async function askOwner(who: string, sites: string[]): Promise<void> { for (const host of sites.slice(0, PER_PERSON)) await db.batch([{ sql: "INSERT INTO ai_waiting (project, host, who, at) VALUES ('', ?, ?, ?) ON CONFLICT (host, who) DO UPDATE SET at = excluded.at", values: [host, who, base.time()] }, { sql: "DELETE FROM ai_waiting WHERE who = ? AND host NOT IN (SELECT host FROM ai_waiting WHERE who = ? ORDER BY at DESC, rowid DESC LIMIT ?)", values: [who, who, PER_PERSON] }]); }
    async function waitingSites(c: Copy): Promise<string[]> {
      const rows = await db.all<{ host: string; who: string }>("SELECT host, who FROM ai_waiting ORDER BY at DESC, rowid DESC LIMIT 1000"), turn = new Map<string, number>();
      return [...new Set(rows.map(r => { const n = turn.get(r.who) ?? 0; turn.set(r.who, n + 1); return { host: r.host, n }; }).sort((a, b) => a.n - b.n).map(r => r.host))].filter(h => !extra(c).includes(h)).slice(0, SHOWN);
    }
    const closed = () => Response.json({ error: "PACT doesn't have this page." }, { status: 404 });
    const door = (method: Door["method"], path: string, open: (r: Request, c: Copy) => Promise<Response>, limit?: number): Door => ({ method, path, ...(limit ? { limit } : {}), async open(r) { const c = await copy(); return c.apps === 1 ? open(r, c) : closed(); } });
    const shortRound = async (me: Account, r: Awaited<ReturnType<typeof records.collection>>) => ({ id: r.id, label: r.label, released: r.stopped ? null : r.released, personal: !!r.kit.comparison, ratings: !r.kit.comparison || (await ratingsFor(base, me, r)) !== null });
    const roundOf = async (me: Account, project: string, id: string) => { const r = await records.collection(id); return r.project === project ? shortRound(me, r) : null; };
    // What the tasks of a project rest on: the round of their plan, and the round of each finding they come from. A finding nobody knows counts as a round nobody knows, so its task stays.
    const restsOf = async (project: string): Promise<Rests | null> => {
      const r = await inTime(w => base.ask<{ tasks: { id: string; collection: string | null; findings: string[] }[] }>("plan.rests", { project }, w)); if (!Array.isArray(r?.tasks)) return null;
      const from = new Map((r.tasks.some(t => t.findings.length) ? await inTime(w => base.askAll<{ id: string; collection: string }[]>("findings.rounds", { project }, w)) : []).flatMap(x => (Array.isArray(x) ? x : [])).map(f => [f.id, f.collection]));
      return { tasks: new Map(r.tasks.map(t => [t.id, [t.collection, ...t.findings.map(f => from.get(f) ?? UNKNOWN)]])) };
    };
    const FAILED = fixed`This isn't working right now. Everything else in PACT is fine.`, UNSURE = fixed`PACT can't look for names right now, because a part of it isn't working. So nothing goes to an AI.`;
    const RATE = fixed`You have reached the number of requests this PACT allows for one person this month. The person who runs this PACT can raise it.`;

    function toolsFor(me: Account, app: string, c: Copy) {
      const server = new McpServer({ name: "pact", title: "PACT", version: "1.0.0" }, { instructions: INSTRUCTIONS });
      // Only what is ready can be said to an app: made in out.ts, or a sentence that stands in this program.
      const said = (text: Ready, wrong = false) => ({ content: [{ type: "text" as const, text }], ...(wrong ? { isError: true } : {}) });
      const rulesOf = async (project: string): Promise<Rules> => { const a = await allowed(project); return { ...await knownOf(project, a.appNames, await records.template(project)), comments: a.appComments }; };
      const open = async (project: string) => (await base.on(project)) && (await allowed(project)).apps;
      for (const t of TOOLS) {
        const inputSchema = z.object({ ...(t.needs === "nothing" ? {} : { project: z.string().describe("The id of the project, from list_projects") }), ...(t.needs === "round" ? { round: z.string().describe("The id of the round, from look_at_project") } : {}) } as Record<string, z.ZodString>);
        server.registerTool(t.name, { title: t.title, description: t.about, inputSchema, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }, async i => {
          let out: ReturnType<typeof wayOut> | null = null;
          try {
            if (!(await count(me.id, c.each))) return said(RATE, true);
            if (t.needs === "nothing") {
              const list: Ready[] = []; for (const p of (await base.act<{ projects: { id: string; name: string; example: number }[] }>(me, "me", {})).projects) if ((await maybe(memberOf(me, p.id))) && await maybe(open(p.id))) list.push(wayOut({ ...(await rulesOf(p.id)), kit: [p.name] }).bytes({ project: p.id, name: p.name, madeUp: p.example === 1 }));
              await base.note(me, null, "An AI app read: project names", app); return said(list.length ? together("projects", list) : fixed`No project here is open to AI apps. The owner of a project can allow it in PACT, under Setup, on the page AI helper.`);
            }
            // One answer for "it isn't there", "it isn't yours" and "it isn't open to AI apps".
            const project = String(i.project), shut = fixed`PACT can't find this, or you may not open it with an AI app. Use list_projects to see what is open.`;
            if (!(await maybe(memberOf(me, project))) || !(await maybe(open(project)))) return said(shut, true);
            const rules = await rulesOf(project); out = wayOut(rules); if (!out.sure) return said(UNSURE, true);
            const read = await base.act<{ kit: Template }>(me, "project.read", { project });
            const r = t.needs === "round" ? await maybe(records.collection(String(i.round))) : null; if (t.needs === "round" && r?.project !== project) return said(shut, true);
            const result = await runTool(t, { act: (name, input) => base.act(me, name, input), on: part => base.on(project, part), find: id => roundOf(me, project, id), rests: () => restsOf(project), me: me.id, project, rules, kit: r ? r.kit : read.kit, round: r ? await shortRound(me, r) : null });
            await base.note(me, project, `An AI app read: ${t.kinds}`, app);
            const ready = out.bytes(result); return said(out.held() && result && typeof result === "object" ? wayOut(rules).bytes({ ...result, heldBack: heldBack(out.held()) }) : ready);
          } catch (e) {
            if (e instanceof NotForYou) return said(fixed`PACT can't find this, or this person may not see it.`, true);
            if (e instanceof Error && ["Refused", "NeedsTwoSteps", "Changed", "NotConnected"].includes(e.name)) return said(out ? out.bytes(e.message) : FAILED, true);
            if (e instanceof PartBroken && e.message === new PartBroken(true).message) return said(fixed`PACT couldn't answer in time, so there is no answer, not even a part of it. Ask again in a moment.`, true);
            // What went wrong inside is for the person who runs PACT. The app only hears that it did.
            console.error('Part "ai", an AI app:', e instanceof Error ? e.stack : e); return said(FAILED, true);
          }
        });
      }
      return server;
    }
    const doors: Door[] = [
      door("GET", "/.well-known/oauth-authorization-server", async r => (await apps()).handle("about", r)),
      door("GET", "/.well-known/oauth-protected-resource", async r => (await apps()).handle("address", r)),
      door("GET", `/.well-known/oauth-protected-resource${AT}`, async r => (await apps()).handle("address", r)),
      door("POST", DOORS.register, async r => (await apps()).handle("register", r)),
      door("POST", DOORS.token, async r => (await apps()).handle("token", r)),
      door("POST", DOORS.revoke, async r => (await apps()).handle("revoke", r)),
      // Nobody gets anything here. A signed-in person goes on to the page with the question, and anybody else signs in first.
      door("GET", DOORS.authorize, async (r, c) => {
        const back = (where: string) => new Response(null, { status: 302, headers: { location: `${here}/#/copy/ai-app/${where}` } }), query = new URL(r.url).search.slice(1);
        if (!(await base.whoIs(r))) return back(`start/${encodeURIComponent(query)}`);
        const a = await apps(), reply = await a.handle("authorize", r), to = reply.headers.get("location") ?? "";
        if (to.startsWith(`${here}/#/copy/ai-app/ask/`)) return reply;
        // Something is wrong with the request. Only an app that may connect hears that itself. A stranger's request never sends anybody anywhere.
        const app = await a.look(clientOf(query)); return app && trusted(c, app) && app.addresses.some(x => samePlace(x, to)) ? reply : back("wrong");
      }),
      door("POST", "/ai/answer", async (r, c) => {
        // Only PACT's own page may give the answer, and a yes needs a fresh code from the person's phone.
        if (r.headers.get("origin") !== here || !r.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "PACT only takes this from its own page." }, { status: 403 });
        const me = await base.whoIs(r), i = (await r.json().catch(() => null)) as { question?: unknown; yes?: unknown; code?: unknown } | null, no = (error: string, status = 422) => Response.json({ error }, { status });
        if (!me) return no("Please sign in first.", 401);
        if (!me.twoStep) return Response.json({ error: "Turn on two-step sign-in for your account first.", twoStep: true }, { status: 403 });
        if (typeof i?.question !== "string") return no("PACT couldn't read this request.", 400);
        const a = await apps(), app = await a.look(clientOf(i.question)), sure = i.yes === true, code = String(i.code ?? "").replace(/\D/g, "");
        if (!app || (sure && !trusted(c, app))) return no("PACT doesn't know this app. The person who runs this PACT can allow it first.");
        // One code from the phone is good for one yes. It is written down first, so two at the same moment can't both use it.
        if (sure) { const [first] = await db.batch([{ sql: "INSERT INTO ai_codes (project, code, at) VALUES ('', ?, ?) ON CONFLICT (code) DO NOTHING", values: [await base.fingerprint(`${me.id} ${code}`), base.time()] }, { sql: "DELETE FROM ai_codes WHERE at < ?", values: [new Date(base.now().getTime() - 36e5).toISOString()] }]); if (!first) return no("You used this code already. Wait for the next one on your phone."); }
        const done = await a.answer(r, { question: i.question, yes: sure, code });
        if (sure && "problem" in done && done.problem !== "old") await db.batch([{ sql: "DELETE FROM ai_codes WHERE code = ?", values: [await base.fingerprint(`${me.id} ${code}`)] }]); // it let nobody in
        if ("problem" in done) return no(done.problem === "code" ? "This code isn't right. Use the newest one from your phone." : done.problem === "too many" ? "Too many tries. Wait a minute, then try again." : "This question is too old. Go back to the AI app and connect again.");
        if (!sure) return Response.json(trusted(c, app) ? done : { go: null }); // a stranger's app hears nothing, and nobody is sent to it
        // Were all apps stopped at this very moment? Then this yes doesn't stay behind for later.
        const now = await copy(); if (now.apps !== 1 || !trusted(now, app)) { await a.cutOff(app.app, me.id); return no("AI apps can't connect now."); }
        await base.note(me, null, "Let an AI app in", app.returnsTo.join(" "));
        return Response.json(done);
      }),
      door("POST", AT, async (r, c) => (await apps()).enter(r, async ({ account, app }) => {
        const a = await (await apps()).look(app); if (!a || !trusted(c, a)) return Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "This app isn't allowed here any more." }, id: null }, { status: 403 });
        // The whole answer is read before it leaves, so the work stays inside the time limit and the safety net of a door.
        const reply = await createMcpHandler(() => toolsFor(account, a.returnsTo.join(" "), c), { maxSubscriptions: 0, keepAliveMs: 0, maxRequestBodySize: 200_000, onerror: e => console.error('Part "ai", an AI app:', e.message) }).fetch(r), said = await reply.text();
        return new Response(said || null, { status: reply.status, headers: reply.headers });
      }), 80), // longer than any part it asks. So an app hears which answer was too slow, and the door doesn't just shut
    ];

    const forgetAsk = { provider: null, address: null, model: null, key: null };
    return {
      actions: {
        // ---------- The whole copy ----------
        "ai.copy": action({
          who: "The person this copy belongs to", copy: true, input: group({}), check: who => keeperOnly(who),
          async run(who) {
            const c = await copy(), waiting = await waitingSites(c);
            return { ownServer: local, providers: PROVIDERS.map(({ id, way, name, about, cost, needs, steps, example }) => ({ id, way, name, about, cost, needs, steps, example: example ?? null })), guides: APPS.map(({ back: _b, describes: _d, ...a }) => a),
              on: await stillOn(await keeperOnly(who)), now: c.provider ? { provider: c.provider, name: provider(c.provider)?.name ?? c.provider, model: c.model, address: c.address, most: c.most, used: await used("ask") } : null, most: c.most,
              apps: { on: c.apps === 1, each: c.each, address: `${here}${AT}`, online: online(), allowed: extra(c), waiting, in: c.apps === 1 ? (await (await apps()).list()).map(x => ({ ...describe(x), account: x.account, person: x.person, since: x.since })) : [] } };
          },
        }),
        "ai.models": action({ who: "The person this copy belongs to", copy: true, limit: LONG, input: group({ "provider!": words, key: text, address: text }), check: who => keeperOnly(who), run: async (_, i) => ({ models: await plainly(models({ ...given(i), own: local }, way)) }) }),
        "ai.connect": action({
          who: "The person this copy belongs to", copy: true, note: "Connected an AI", limit: LONG, input: group({ "provider!": words, key: text, address: text, "model!": words, "most!": whole }), check: who => keeperOnly(who),
          async run(me, i) {
            const seen = await copy(), { key, ...g } = given(i), model = i.model.trim().slice(0, 200); if (!model) refuse("Choose a model first."); if (i.most < 1 || i.most > 100_000) refuse("Choose a number from 1 to 100,000.");
            const what = { ...g, model, most: i.most, key: key ? await base.seal(purposeOf(g.provider, g.address), key) : null };
            await (g.provider === seen.provider && g.address === seen.address ? save(what, seen) : newAi(me, "inside", what, seen));
          },
        }),
        "ai.limits": action({ who: "The person this copy belongs to", copy: true, note: "Changed how much AI may be used", input: group({ most: whole, each: whole }), check: who => keeperOnly(who), async run(_, i) { for (const n of [i.most, i.each]) if (n !== undefined && (n < 1 || n > 100_000)) refuse("Choose a number from 1 to 100,000."); await save({ ...(i.most ? { most: i.most } : {}), ...(i.each ? { each: i.each } : {}) }); } }),
        // A test with made-up answers. It says the company's own words too, because nothing real was sent.
        "ai.try": action({
          who: "The person this copy belongs to", copy: true, note: "Tried the AI with made-up answers", limit: LONG, input: group({}), check: who => keeperOnly(who),
          async run() {
            const c = await copy(), to = await chosen(c), p = prepare("explain", SAMPLE, { switches: { names: false, comments: false }, people: [], smallest: 2, room: provider(c.provider!)?.room ?? 9000 });
            if (!(await count("ask", c.most))) refuse("The number of requests for this month is used up. Raise it first.");
            try { return { works: true, answer: await ask(p, to, { ...way, again: () => count("ask", c.most) }) }; } catch (e) { if (e instanceof AiTrouble) return { works: false, reason: e.reason, ...REASONS[e.reason], said: e.said }; throw e; }
          },
        }),
        "ai.example": action({ who: "The person this copy belongs to", copy: true, input: group({}), check: who => keeperOnly(who), run: async () => preview(prepare("explain", SAMPLE, { switches: { names: false, comments: false }, people: [], smallest: 2, room: 9000 })) }),
        "ai.disconnect": action({
          who: "The person this copy belongs to", copy: true, note: "Disconnected the AI", input: group({ "what!": oneOf("ask", "apps", "all") }), check: who => keeperOnly(who),
          async run(_, { what }) {
            const c = await copy(); // the doors close first, then every app is cut off one by one
            await save({ ...(what === "apps" ? {} : forgetAsk), ...(what === "ask" ? {} : { apps: 0, hosts: "[]" }) });
            if (what !== "ask") await db.batch([{ sql: "DELETE FROM ai_waiting" }]);
            if (what !== "ask" && c.apps === 1) { const a = await apps(); for (const x of new Set((await a.list()).map(x => x.app))) await a.cutOff(x); }
          },
        }),
        "ai.allOff": action({ who: "The person this copy belongs to", copy: true, note: "Switched AI off in every project", input: group({}), check: who => keeperOnly(who), async run() { await db.batch([{ sql: "UPDATE ai_allowed SET use = 0, names = 0, comments = 0, again = 0, apps = 0, app_names = 0, app_comments = 0, app_again = 0" }]); } }),
        "ai.appsOn": action({ who: "The person this copy belongs to", copy: true, note: "Let AI apps connect", input: group({ "understood!": yes }), check: who => keeperOnly(who), async run(me, i) { if (!i.understood) refuse("Say first that you have read what this means."); const seen = await copy(), a = await apps(); if (seen.apps !== 1) for (const x of new Set((await a.list()).map(x => x.app))) await a.cutOff(x); /* nothing from before comes back */ await (seen.apps === 1 ? save({ apps: 1 }, seen) : newAi(me, "apps", { apps: 1 }, seen)); } }),
        "ai.appsHost": action({
          who: "The person this copy belongs to", copy: true, note: "Changed which AI apps may connect", input: group({ "host!": words, "on!": yes }), check: who => keeperOnly(who),
          async run(_, i) { const c = await copy(), host = i.host.trim().toLowerCase(); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) refuse("This isn't the name of a site, such as app.example.com."); await save({ hosts: JSON.stringify(i.on ? [...new Set([...extra(c), host])].slice(0, 20) : extra(c).filter(h => h !== host)) }, c); await db.batch([{ sql: "DELETE FROM ai_waiting WHERE host = ?", values: [host] }]); },
        }),
        "ai.appsCut": action({ who: "The person this copy belongs to", copy: true, note: "Cut off an AI app", input: group({ "app!": words, account: text }), check: who => keeperOnly(who), async run(_, i) { await (await apps()).cutOff(i.app, i.account); } }),

        // ---------- One person ----------
        // What the page with the question needs. An app that isn't known is written down for the owner of the copy, by its host only.
        "ai.appAsks": action({
          who: "Anyone signed in", copy: true, input: group({ "question!": words }), check: async who => signedIn(who),
          async run(me, i) {
            const c = await copy(); if (c.apps !== 1) notForYou();
            const app = await (await apps()).look(clientOf(i.question)); if (!app) return refuse("PACT can't find this app. Go back to it and connect again.");
            const ok = trusted(c, app); if (!ok) await askOwner(me.id, [...new Set(app.addresses.map(siteOf))].filter((h): h is string => !!h && !extra(c).includes(h)));
            let open = 0; for (const p of (await base.act<{ projects: { id: string }[] }>(me, "me", {})).projects) if ((await maybe(memberOf(me, p.id))) && (await base.on(p.id)) && (await allowed(p.id)).apps) open++;
            return { ...describe(app), ok, twoStep: me.twoStep, open }; // open: how many projects it could read now
          },
        }),
        "ai.mine": action({ who: "Anyone signed in, about themself", copy: true, input: group({}), check: async who => signedIn(who), run: async me => ({ apps: (await copy()).apps === 1 ? (await (await apps()).list(me.id)).map(x => ({ ...describe(x), since: x.since })) : [] }) }),
        "ai.mineCut": action({ who: "Anyone signed in, about themself", copy: true, note: "Took back the yes for an AI app", input: group({ "app!": words }), check: async who => signedIn(who), async run(me, i) { if ((await copy()).apps === 1) await (await apps()).cutOff(i.app, me.id); } }),

        // ---------- One project ----------
        "ai.project": action({ who: "Anyone in the project", input: group({ "project!": words }), check: inProject, async run({ project }) { const c = await copy(), [a] = await db.all<{ again: number | null; app_again: number | null }>("SELECT again, app_again FROM ai_allowed WHERE project = ?", [project]); return { ...(await allowed(project)), again: a?.again === 1, appAgain: a?.app_again === 1, turn: c.turn, appTurn: c.app_turn, connected: c.provider ? { name: provider(c.provider)?.name ?? c.provider, pretend: provider(c.provider)?.way === "pretend" } : null, appsOn: c.apps === 1 }; } }),
        "ai.allow": action({
          who: "A project owner", note: "Changed what AI may see in this project", input: group({ "project!": words, "use!": yes, "names!": yes, "comments!": yes, "apps!": yes, "appNames!": yes, "appComments!": yes, turn: whole, appTurn: whole }),
          async check(who, i) { const ready = await may(who, i.project, "setup"); if (!ready.m.owner) notForYou(); return ready; },
          async run(_, i) {
            await namesOf(i.project); // PACT remembers here which parts know names
            // The page showed another AI than the one that is there now. Then this yes was for that one.
            const c = await copy(); if ((i.turn !== undefined && i.turn !== c.turn) || (i.appTurn !== undefined && i.appTurn !== c.app_turn)) refuse("Another AI was connected in the meantime. Load this page again, and look at what it may see.");
            await db.batch([{ sql: "INSERT INTO ai_allowed (project, use, names, comments, apps, app_names, app_comments, again, app_again) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0) ON CONFLICT (project) DO UPDATE SET use = excluded.use, names = excluded.names, comments = excluded.comments, apps = excluded.apps, app_names = excluded.app_names, app_comments = excluded.app_comments, again = 0, app_again = 0", values: [i.project, ...[i.use, i.names, i.comments, i.apps, i.appNames, i.appComments].map(x => (x ? 1 : 0))] }]);
          },
        }),
        // For the findings of one round: for which ones AI can't do anything, and the one reason. So nobody presses a button that can't work.
        "ai.can": action({
          who: "Anyone who may see the findings of the round", input: group({ "project!": words, "collection!": words }),
          async check(who, i) {
            const { me, project } = await inProject(who, i), round = await hush(records.collection(i.collection)); if (round.project !== project) notForYou();
            return { project, round, findings: (await base.act<{ findings: { id: string }[] }>(me, "findings.list", { collection: round.id })).findings };
          },
          async run({ project, round, findings }): Promise<{ not: Record<string, { why: Stays; say: string }> }> {
            const kit = await records.template(project), a = await allowed(project), smallest = groupMinimum(await base.strictest(round, kit)), out = wayOut(await knownOf(project, a.names, kit)), not: Record<string, { why: Stays; say: string }> = {};
            for (const x of findings) { const f = fromList(x), why = f && staysHere(factsOf(f, round.kit, { personal: !!round.kit.comparison, released: round.released !== null && !round.stopped })[0]!, a, smallest, out); if (why) not[x.id] = { why, say: STAYS[why] }; }
            return { not };
          },
        }),
        "ai.look": action({
          who: "Anyone who may see what the question is about", input: question, check: mayAsk,
          async run({ got }, i) { const c = await copy(), { p } = await prepared(got, i as unknown as Asked, provider(c.provider ?? "")?.room ?? 9000); return { ...preview(p), to: provider(c.provider ?? "")?.name ?? null }; },
        }),
        "ai.ask": action({
          who: "Anyone who may see what the question is about, once the project's owner allows AI", limit: LONG, input: question, check: mayAsk,
          async run({ me, project, got }, i) {
            const c = await copy(), { p, a } = await prepared(got, i as unknown as Asked, provider(c.provider ?? "")?.room ?? 9000);
            if (!a.use && i.use !== "map") refuse("The owner of this project hasn't switched AI on."); if (!a.use) refuse("Switch AI on for this project first, under Setup, on the page AI helper.");
            const to = await chosen(c); if (p.empty) nothing(p);
            if (!(await count("ask", c.most))) refuse("The number of AI requests for this month is used up. Everything else keeps working. The person who runs this PACT can raise it.");
            const line = logLine(p, to); await base.note(me, project, `Asked AI (${line.provider}, ${line.model}): ${line.use}`, line.kinds.join(" "));
            return { ...(await plainly(ask(p, to, { ...way, again: () => count("ask", c.most) }))), leftOut: p.leftOut, letters: p.letters, by: { name: provider(c.provider!)!.name, model: c.model, pretend: provider(c.provider!)!.way === "pretend" } };
          },
        }),
      },
      doors,
    };
  },
} satisfies PartServer;


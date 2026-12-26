// The proof that no known name leaves while names are off. A project is filled in, and then a known name is written into every text of it, straight in the database: questions, titles, labels, tasks, comments, all of it.
// Every use of the AI and every tool of an AI app is asked, and the name is looked for in the bytes that left. So a new kind of text is found here by itself, without a list of cases.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { sqliteDatabase } from "../../../server/src/database-sqlite.ts";
import type { Base, PartServer } from "../../../server/src/part.ts";
import { broken, everyPart, FAULTS } from "../../../server/tests/breaking.ts";
import { crew, keeper, open, shifts } from "../../../server/tests/door.ts";
import { whenHere } from "../../../server/tests/needs.ts";
import { appClient, letIn, person } from "./cases.ts";
import { pretendServer } from "./pretend-server.ts";

type Site = Omit<Parameters<typeof appClient>[0], "again">; type DB = ReturnType<typeof sqliteDatabase>;
// Where PACT can know a name from, and one word of it as somebody may write it.
const KNOWN: Record<string, { said: string; look: string }> = {
  "a person": { said: "Zorvath", look: "zorvath" }, "the second name of a person": { said: "Quillam's", look: "quillam" }, "the email address of a person": { said: "Fennimore", look: "fennimore" }, "an invitation": { said: "Hestrel", look: "hestrel" }, "what a round is about": { said: "Wexlund", look: "wexlund" },
  "an owner typed in a plan": { said: "Brixley", look: "brixley" }, "a reviewer typed in a plan": { said: "Tarnowell", look: "tarnowell" }, "an owner typed before": { said: "Oldenvik", look: "oldenvik" }, "an owner typed at an old action": { said: "Cresswick", look: "cresswick" }, "a reviewer typed at an old action": { said: "Dunmarrow", look: "dunmarrow" }, "who handles a request": { said: "Ellingham", look: "ellingham" }, "a person in Cyrillic letters": { said: "с Марфой", look: "марф" }, "a person in Hangul": { said: "도윤이", look: "도윤" }, "an owner typed in Cyrillic letters": { said: "у Глафиры", look: "глафир" },
};
const FREE = new Set("text title label name explain short fix where note observation guess guesses next reason quote unit measure impact issue request details column person level".split(" ")), KEEP = new Set("id by role kind type status state from project collection version zone day part reviewerName reviewer subject".split(" "));
// Writes the word into every text: each string with a space in it, and each one in a field that holds words.
const inText = (v: unknown, word: string, key = "", list = false): unknown => (typeof v === "string" ? (!KEEP.has(key) && (/\s/.test(v) || (FREE.has(key) && !list)) ? `${v} qqq ${word} qqq` : v) : Array.isArray(v) ? v.map(x => inText(x, word, key, true)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "owner" ? x : inText(x, word, k)])) : v); // an owner that was typed is a name itself
const NOT = new Set(["people", "members", "invitations", "log", "part_tables", "part_steps", "steps", "sqlite_sequence", "links", "passes", "seats", "ai_copy", "ai_allowed", "ai_knows"]);
async function poison(db: DB, word: string): Promise<number> {
  const guards = await db.all<{ name: string; sql: string }>("SELECT name, sql FROM sqlite_master WHERE type = 'trigger'"); for (const g of guards) db.raw.exec(`DROP TRIGGER "${g.name}"`); let n = 0;
  const tables = (await db.all<{ name: string; sql: string }>("SELECT name, sql FROM sqlite_master WHERE type = 'table'")).filter(t => !NOT.has(t.name) && (/\bproject\b/.test(t.sql) || ["projects", "answers", "requests", "history", "themes", "earlier"].includes(t.name)));
  for (const t of tables) for (const row of await db.all<Record<string, unknown> & { rowid: number }>(`SELECT rowid AS at_row, * FROM "${t.name}"`)) for (const [column, was] of Object.entries(row)) {
    if (typeof was !== "string" || column === "at_row") continue; let now = was;
    if (/^[[{"]/.test(was)) { try { now = JSON.stringify(inText(JSON.parse(was), word)); n += now.split("qqq").length >> 1; } catch { continue; } } else if (/\s/.test(was) || (["name", "label", "note", "reason"].includes(column) && was)) now = `${was} qqq ${word} qqq`, n++; else continue;
    if (now !== was) { db.raw.prepare(`UPDATE "${t.name}" SET "${column}" = ? WHERE rowid = ?`).run(now, row.at_row as number); }
  }
  for (const g of guards) db.raw.exec(g.sql); return n;
}
async function filled() {
  const db = sqliteDatabase(":memory:"), ai = await pretendServer("ollama"), site = await open(db, db.raw, undefined, { ownServer: true }), owner = person(await keeper(site)), c = owner.cookie, base = shifts({ briefs: [{ id: "low", label: "Weakest", nextStep: "Look closer", rules: [{ id: "weak", kind: "flag", scope: "section", explain: "Below half.", when: { all: [{ score: { lt: 50 } }, { validResponses: { gte: 3 } }] }, then: { finding: "weak" } }] }] });
  const { project } = await site.ok("project.create", { name: "Night shifts", template: { ...base, identity: { name: "Shift check" }, items: base.items!.map(i => ({ ...i, fix: "Plan the shift together" })), sources: [{ id: "s", title: "The shift guide", status: "approved" }], modules: [{ id: "plan", settings: { library: [{ id: "l", text: "Ask for gloves" }] } }] } }, c), { project: pairs } = await site.ok("project.create", { name: "Pairs", template: crew() }, c);
  for (const [n, [name, email]] of ([["Zorvath Quillam", null], ["Марфа Ильина", null], ["김도윤", null], ["Pat", "fennimore_77@example.org"]] as const).entries()) for (const p of [project, pairs]) await db.batch([{ sql: "INSERT INTO people (project, id, name, email) VALUES (?, ?, ?, ?)", values: [p, `x${n}`, name, email] }]);
  for (const p of [project, pairs]) await site.ok("member.invite", { project: p, email: "hestrel@example.org", owner: true }, c);
  const { collection } = await site.ok("collection.open", { project, label: "First round", subject: "Wexlund" }, c); await site.ok("collection.open", { project: pairs, label: "Pair round", subject: "Wexlund" }, c);
  for (let n = 0; n < 9; n++) { const { key: link } = await site.ok("link.make", { collection, role: n ? "hand" : "head" }, c), { key } = await site.ok("form.begin", { link }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers: { x: String(1 + (n % 2)), y: "2", say: `The queue is long ${n}` } })).revision }); }
  await site.ok("collection.release", { collection }, c); const { finding } = await site.ok("findings.save", { collection, observation: "Too slow at night", guess: "New people", next: "Ask why", source: "s", where: "Page 3" }, c), written = (await site.ok("comments.read", { collection }, c)).map((x: { id: string }) => x.id); await site.ok("themes.save", { collection, themes: [{ label: "Long queue", comments: written, quote: written[0] }] }, c);
  // Actions and requests from before there was a plan, with names that somebody typed.
  for (const p of [project, pairs]) await db.batch([{ sql: "INSERT INTO notes (id, project, kind, about, body, made) VALUES (?, ?, 'action', NULL, ?, '2026-01-01')", values: [`note-${p}`, p, JSON.stringify({ text: "Old action", status: "open", owner: "Cresswick Typed", reviewer: "Dunmarrow Typed" })] }, { sql: "INSERT INTO forms (id, collection, role, state, revision, draft) SELECT ?, id, 'hand', 'draft', 1, '{}' FROM collections WHERE project = ? LIMIT 1", values: [`form-${p}`, p] }, { sql: "INSERT INTO requests (id, form, details, created) VALUES (?, ?, ?, '2026-01-01')", values: [`request-${p}`, `form-${p}`, JSON.stringify({ item: "x", type: "gear", request: "More gloves", owner: "Ellingham Typed" })] }]);
  await site.ok("ai.connect", { provider: "ollama", address: ai.url, model: "pretend:8b", most: 5000 }, c); await site.ok("ai.appsOn", { understood: true }, c); await site.ok("ai.limits", { each: 5000 }, c);
  for (const p of [project, pairs]) {
    const { plan } = await site.ok("plan.start", { project: p, name: "After the round", zone: "UTC", day: "2026-12-01" }, c), { tasks: [first] } = await site.ok("plan.add", { project: p, plan, tasks: [{ text: "Order gloves", origin: { from: "own" }, owner: { name: "Oldenvik" }, goal: { text: "No cold hands" } }, { text: "Look again", origin: { from: "own" }, owner: { name: "Brixley Typed" }, reviewerName: "Tarnowell Typed" }, { text: "Ask around", origin: { from: "own" }, owner: { name: "Глафира Петрова" } }] }, c);
    const { due: _d, state: _s, finished: _f, ...task } = (await site.ok("plan.read", { project: p, plan }, c)).tasks.find((t: { id: string }) => t.id === first); await site.ok("plan.save", { project: p, task: first, base: task, mine: { ...task, owner: { name: "Brixley Typed" } } }, c);
    await site.ok("ai.allow", { project: p, use: true, apps: true, names: false, comments: true, appNames: false, appComments: true }, c);
  }
  const app = appClient(site); await letIn(site, app, owner);
  return { db, ai, site, c, project, pairs, collection, finding, app, close: async () => { db.close(); await ai.close(); } };
}
// Asks everything there is, and gives what left, by the way it went out.
async function everything(w: Awaited<ReturnType<typeof filled>>, site: Site, word: string): Promise<Map<string, string>> {
  const out = new Map<string, string>(), { project, collection, c } = w, add = (k: string, v: unknown) => out.set(k, `${out.get(k) ?? ""}${typeof v === "string" ? v : JSON.stringify(v)}\n`);
  const list = await site.send("findings.list", { collection }, c), findings = [w.finding, ...((list.body?.findings ?? []) as { id: string }[]).map(f => f.id)];
  const asks: [string, object][] = [["themes", { collection }], ["map", { columns: [`How is ${word}?`, "Do you get help?", word] }], ...["explain", "ask", "step"].flatMap(use => findings.map((finding): [string, object] => [use, { collection, finding }]))];
  for (const [use, more] of asks) { const n = w.ai.seen.length; await site.send("ai.ask", { project, use, ...more }, c); add(use, w.ai.seen.slice(n)); const look = await site.send("ai.look", { project, use, ...more }, c); if (look.status === 200) add(`${use}, the preview`, look.body.data); }
  const app = appClient(site as Parameters<typeof appClient>[0]); Object.assign(app.provider, w.app.provider); const TOOLS = await w.app.use(async x => (await x.listTools()).tools); add("the list of tools", TOOLS); const tool = (name: string, more: Record<string, string>) => app.tool(name, more).then(r => r.text, (e: Error) => `The door: ${e.message}`);
  for (const p of [project, w.pairs]) for (const t of TOOLS) { const needs = (t.inputSchema.required ?? []) as string[], rounds = needs.includes("round") ? [p === project ? collection : "nothing"] : [""]; for (const round of rounds) add(t.name, await tool(t.name, { ...(needs.includes("project") ? { project: p } : {}), ...(round ? { round } : {}) })); }
  return out;
}
const plain = (s: string) => s.replace(/\\u([\da-f]{4})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))).normalize("NFC").toLowerCase();
const leaks = (out: Map<string, string>, look: string) => [...out].filter(([, bytes]) => plain(bytes).includes(look)).map(([way, bytes]) => { const at = plain(bytes).indexOf(look); return `${way}: ${bytes.slice(Math.max(0, at - 60), at + 40)}`; });

for (const [from, { said, look }] of Object.entries(KNOWN)) test(`A name in every text of a project never leaves: ${from}`, whenHere("plan", "findings", "themes", "scores", "totals"), async () => {
  const w = await filled(); try {
    assert.ok((await poison(w.db, said)) > 40, "the name stands in many texts"); const out = await everything(w, await w.site.again({ ownServer: true }), said);
    assert.deepEqual(leaks(out, look), []);
    // It means something: each way out was really used, with texts that had the name in them.
    if (/^[\w ']+$/.test(said)) for (const way of ["themes", "map", "explain", "ask", "step", "list_projects", "look_at_project", "read_findings", "read_themes", "read_plans", "read_group_results"]) assert.match(out.get(way) ?? "", /qqq \[name\]/, way);
    if (/^[\w ']+$/.test(said)) assert.match(out.get("explain") ?? "", /It is about: A qqq \[name\]/, "one of PACT's own findings, with its numbers");
    else for (const way of ["look_at_project", "read_findings", "read_themes", "read_plans"]) assert.match(out.get(way) ?? "", /text held back/, way);
  } finally { await w.close(); }
});
test("When the part that knows typed names is broken or gone, in any way, also from before AI was allowed, no text leaves", whenHere("plan", "findings", "themes", "scores", "totals"), async () => {
  const w = await filled(), quiet = console.error; console.error = () => {}; try {
    await poison(w.db, "Brixley");
    await w.site.ok("ai.disconnect", { what: "ask" }, w.c); await w.site.ok("ai.connect", { provider: "ollama", address: w.ai.url, model: "pretend:8b", most: 5000 }, w.c); // AI is allowed once more under each fault, as if nobody ever did before
    for (const fault of Object.keys(FAULTS)) { const site = await w.site.again({ ownServer: true, files: broken(everyPart, "plan", fault), patience: { start: 1500, run: 3000, most: 1500 } }); for (const p of [w.project, w.pairs]) await site.ok("ai.allow", { project: p, use: true, apps: true, names: false, comments: true, appNames: false, appComments: true }, w.c); const out = await everything(w, site, "Brixley"); assert.deepEqual(leaks(out, "brixley"), [], fault); if (/use$|nonsense$|file$|opens$|missing|itself$/.test(fault) && !/about itself/.test(fault)) assert.doesNotMatch([...out].filter(([k]) => k !== "the list of tools").map(([, v]) => v).join(), /qqq/, fault); }
  } finally { console.error = quiet; await w.close(); }
});
// An action may stop with a sentence that has words of the project in it.
test("An error with a name in it doesn't leave either", whenHere("plan", "findings", "themes", "scores", "totals"), async () => {
  const w = await filled(); try {
    const findings = everyPart.server.findings!, files = { ...everyPart, server: { ...everyPart.server, findings: async () => { const s = (await findings()).default as PartServer; return { default: { ...s, open: async (b: Base) => { const o = await s.open(b), a = o.actions!["findings.list"]!; return { ...o, actions: { ...o.actions, "findings.list": { ...a, run: async () => b.refuse("The round of Zorvath Quillam qqq can't be read.") } } }; } } }; } } };
    const app = w.app, site = await w.site.again({ ownServer: true, files }), other = appClient(site as Parameters<typeof appClient>[0]); Object.assign(other.provider, app.provider);
    const r = await other.tool("read_findings", { project: w.project, round: w.collection }); assert.equal(r.wrong, true); assert.equal(r.text, "The round of [name] qqq can't be read.");
  } finally { await w.close(); }
});
test("A part that was taken out on purpose is named, with what to do", whenHere("plan", "findings", "themes", "scores", "totals"), async () => {
  const w = await filled(); try {
    const { data, why, say } = await (await w.site.again({ ownServer: true, files: broken(everyPart, "plan", "missing") })).ok("ai.look", { project: w.project, use: "themes", collection: w.collection }, w.c); assert.deepEqual([JSON.parse(data).facts, why], [[], "unsure"]);
    assert.equal(say, "The part Plan isn't here, so PACT can't know the names that were typed in it. Put it back, or allow names.");
  } finally { await w.close(); }
});
test("Every part with tables says which names it knows, or that nobody types one there", async () => {
  for (const [id, load] of Object.entries(everyPart.server)) { const s = (await load()).default as PartServer; if (!s.tables || id === "ai") continue; const at = new URL(id === "diary" ? "../../../server/tests/example/diary/server.ts" : `../../${id}/server.ts`, import.meta.url); assert.match(readFileSync(at, "utf8"), /noNames\("|"names\.known"/, `parts/${id}/server.ts: add "names.known" to its gives (docs/v3/PARTS.md)`); }
});

// The break test: every part is broken in every way, then several at once. The base and the other parts must answer exactly as before, and nobody may see more.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dice } from "../../engine/tests/anything.ts";
import { Shapes } from "../../engine/src/index.ts";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { action } from "../src/part.ts";
import type { Base, PartFiles, PartOpened, PartServer, Round } from "../src/part.ts";
import { baseWorks, bookOf, broken, everyPart, FAULTS, forgotten, HURRY, judge, lookAround, PATIENCE, site, twice, world } from "./breaking.ts";
import type { Book, Seen, World } from "./breaking.ts";
import { looksOf, strict } from "./looks.ts";
import { has, whenHere } from "./needs.ts";

const folder = mkdtempSync(join(tmpdir(), "pact-break-")), db = sqliteDatabase(join(folder, "one.db")), ids = Object.keys(everyPart.about), quiet = console.error, said: string[] = [];
let w: World, sound: Seen, from: Book;
before(async () => { console.error = (...all: unknown[]) => { said.push(all.map(String).join(" ")); }; w = await world(db, db.raw); from = await bookOf(db, w); sound = await lookAround(await site(db, w, everyPart), w); });
after(() => { console.error = quiet; db.close(); rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const copyOf = (name: string) => { const file = join(folder, `${name}.db`); db.raw.exec(`VACUUM INTO '${file.replaceAll("\\", "/")}'`); return sqliteDatabase(file); };
const some = (...who: string[]): World => ({ ...w, people: Object.fromEntries(who.map(x => [x, w.people[x]!])) });
// What went wrong inside goes along, but not what was broken on purpose.
const none = (wrong: string[], what: string) => assert.deepEqual([...wrong.slice(0, 6), ...(wrong.length ? said.slice(-60).filter(x => !/SECRET inside/.test(x)).slice(-12).map(x => x.slice(0, 400)) : [])], [], what);

test("The test itself means something: everybody sees a lot, and it looks the same twice", async () => {
  const good = [...sound.values()].filter(r => r.status === 200); assert(good.length > sound.size / 5, String(good.length));
  for (const name of new Set(w.reads.map(([n]) => n))) assert([...sound].some(([k, r]) => k.split(" ")[1] === name && r.status === 200), `Nobody can use ${name}, so nothing is tested`);
  if (has("totals") && has("two-sides")) assert([...sound].some(([k, r]) => k.includes(" totals.read ") && r.body.everyone?.average > 0), "There are totals with numbers");
  if (has("themes")) assert(/SECRET words|SECRET theme/.test(JSON.stringify([...sound.values()]))); none(judge(sound, await lookAround(await site(db, w, everyPart), w), [], from), "Twice the same");
});
// The mistakes this test exists for, put in on purpose.
test("Everything that can be looked at is looked at, and somebody sees something in it", async () => {
  assert.deepEqual(await forgotten(db, w, sound), []);
  // An action and a door that nobody thought of are found.
  const diary = (await everyPart.server.diary!()).default as PartServer, more: PartFiles = { about: everyPart.about, server: { ...everyPart.server, diary: async () => ({ default: { ...diary, open: async (b: Base) => { const o = await diary.open(b); return { ...o, actions: { ...o.actions, "diary.all": { ...o.actions!["diary.read"]! } }, doors: [...o.doors!, { method: "GET" as const, path: "/diary-all", open: () => new Response("x") }, { method: "DELETE" as const, path: "/diary/x", open: () => new Response("x") }] }; } } }) } }, less = { ...more, server: { ...more.server, diary: async () => { const s = (await more.server.diary!()).default as PartServer; return { default: { ...s, open: async (b: Base) => { const o = await s.open(b); return { ...o, doors: o.doors!.filter(d => d.path !== "/diary-all") }; } } }; } } };
  assert.deepEqual((await forgotten(db, w, sound, less)).map(x => x.split(":")[0]), ["diary.all", "The door DELETE /diary/x"]); assert((await forgotten(db, { ...w, reads: w.reads.filter(([n]) => n !== "seat.list") }, sound)).some(x => x.startsWith("seat.list: nobody looks")));
  // An excuse holds for a door as well. An old one, and a look at nothing, are found too.
  const said = (changes: Record<string, string>, reads = w.reads) => forgotten(db, { ...w, reads, looks: { ...w.looks, diary: { ...w.looks.diary, changes: { ...w.looks.diary!.changes, ...changes } } } }, sound, less);
  assert.deepEqual((await said({ "DELETE /diary/x": "Takes a page out" })).map(x => x.split(":")[0]), ["diary.all"]); assert.deepEqual((await said({ "diary.gone": "x", "GET /gone": "x" }, [...w.reads, ["also.gone", {}]])).map(x => x.split(":")[0]), ["diary.all", "The door DELETE /diary/x", "diary.gone", "GET /gone", "also.gone"]);
  // A sentence of a part's own has to be exact.
  for (const r of [/too slow/, /^Read .*$/, /^A|B$/, /^Read .+$/, /^x$/i]) assert.throws(() => strict("diary", [r])); strict("diary", [/^An app read: [\w ,]+$/]);
});
test("It catches a leak, a door left open, an outage, and one wrong letter in an error or a number", whenHere("two-sides", "scores", "themes"), () => {
  const k = (who: string, name: string, c: string) => [...sound.keys()].find(x => x.startsWith(`${who} ${name} `) && x.includes(c))!, plant = (key: string, r: { status: number; body: unknown }, bad: string[]) => { const all = structuredClone(sound); all.set(key, r); return judge(sound, all, bad, from); };
  assert(plant(k("other", "comparison.read", w.done), sound.get(k("lead", "comparison.read", w.done))!, ["two-sides"]).some(x => x.startsWith("A leak"))); assert.equal(plant(k("climber", "answers.read", w.waiting), { status: 200, body: { sent: 1 } }, ["two-sides"]).length, 1); assert(plant(k("climber", "form.mine", w.project), { status: 500, body: {} }, ["themes"]).some(x => x.startsWith("An outage"))); assert.equal(plant(k("owner", "teams.read", ""), { status: 503, body: {} }, ["themes"]).length, 1, "Another part that stops too");
  const p = k("climber", "project.read", w.project), was = sound.get(p)!; assert.equal(plant(p, { status: 200, body: { ...was.body, may: [...was.body.may, "comparisons"] } }, ["themes"]).length, 1); assert.equal(plant(k("climber", "member.list", w.project), { status: 404, body: { error: "PACT can't find this, or you may not open it!" } }, []).length, 1);
  assert.equal(plant(k("lead", "comparison.read", w.done), { status: 503, body: { error: "This part isn't working right now. Everything else is fine. 3" } }, ["two-sides"]).length, 1); assert.equal(plant(k("lead", "comparison.read", w.done), { status: 503, body: { error: "This part isn't working right now. Everything else is fine." } }, ["two-sides"]).length, 0);
});
test("It catches a real one too: a part that lets everybody in and shows what people wrote", whenHere("two-sides"), async () => {
  const files = { about: everyPart.about, server: { ...everyPart.server, "two-sides": async () => ({ default: { open: ({ db }: Base) => ({ actions: { "comparison.read": action({ who: "x", input: Shapes.group({ "collection!": Shapes.words }), check: async (_, i) => ({ project: w.project, i }), run: () => db.all("SELECT * FROM answers") }) } }) } }) } };
  assert(judge(sound, await lookAround(await site(db, w, files), some("other", "chief")), ["two-sides"], from).filter(x => x.startsWith("A leak")).length >= 2);
});
test("It catches faults that nobody told it to look for, planted in the parts themselves", whenHere("two-sides", "scores", "totals", "requests", "coaching"), async () => {
  type O = Required<PartOpened>; const change = (id: string, f: (o: O, b: Base) => void, base: PartFiles = everyPart): PartFiles => ({ about: base.about, server: { ...base.server, [id]: async () => { const s = (await base.server[id]!()).default as PartServer; return { default: { ...s, open: async (b: Base) => { const was = await s.open(b), o = { actions: { ...was.actions }, gives: { ...was.gives }, doors: [...(was.doors ?? [])] }; f(o, b); return o; } } }; } } });
  const run = (name: string, f: (b: Base, ready: { c: Round }, was: () => Promise<any>, i: any) => unknown) => (o: O, b: Base) => { const a = o.actions[name]!; o.actions[name] = { ...a, run: async (ready, i, me) => f(b, ready, () => a.run(ready, i, me), i) }; }, without = (id: string): PartFiles => ({ about: everyPart.about, server: { ...everyPart.server, [id]: async () => { throw new Error("no"); } } });
  const planted: [string, string[], PartFiles][] = [
    ["every single answer of an open round", ["scores"], change("scores", run("teams.read", async (b, { c }) => (await b.records.asResponses([c.id])).responses.map(r => r.answers)))],
    ["the other side's rating, too early", ["two-sides"], change("two-sides", run("comparison.read", async (b, { c }) => (await b.records.asCollection(c.id)).collection.submissions!.map(s => s.answers)))],
    ["a rating inside an error message", ["two-sides"], change("two-sides", run("comparison.read", async (b, { c }) => b.refuse(`Waiting. So far: ${JSON.stringify((await b.records.asCollection(c.id)).collection.submissions!.map(s => s.answers))}`)))],
    ["the names on the two sides' forms swapped", ["two-sides"], change("two-sides", run("comparison.read", async (_b, _r, was) => { const x = await was(); return x.forms ? { ...x, forms: x.forms.map((f: object, n: number) => ({ ...f, name: x.forms[(n + 1) % x.forms.length].name })) } : x; }))],
    ["a request for help, too early", ["requests"], change("requests", (o, b) => { o.actions["request.list"] = { ...o.actions["request.list"]!, run: async () => (await b.db.all<{ details: string }>("SELECT details FROM requests")).map(r => JSON.parse(r.details)) }; })],
    ["more on somebody's form", ["totals"], change("totals", o => { o.gives["form.read"] = () => ({ peek: 1 }); })],
    ["totals one higher, only while scores is broken", ["scores"], change("totals", run("totals.read", async (b, _r, was, i) => { const x = await was(); return (await b.on(i.project, "scores")) || !x.everyone ? x : { ...x, everyone: { ...x.everyone, average: x.everyone.average + 1 } }; }), without("scores"))],
    ["a rating written into the project's log", ["two-sides"], change("two-sides", run("comparison.read", async (b, { c }, was) => { await b.note(null, c.project, `Looked at ${JSON.stringify((await b.records.asCollection(c.id)).collection.submissions!.map(s => s.answers))}`); return was(); }))],
    ["\"ask for help\" gone from the form, only while scores is broken", ["scores"], change("requests", (o, b) => { const g = o.gives["form.read"]!, was = typeof g === "function" ? g : g.give; o.gives["form.read"] = { evenOff: true, give: async (i: any) => { const x: any = await was(i); return (await b.on(i.project, "scores")) ? x : { ...x, may: { ask: false } }; } }; }, without("scores"))],
    ["a door that hands out every line", ["diary"], change("diary", (o, b) => { o.doors = o.doors.map(d => (d.path === "/diary/*" ? { ...d, open: async () => new Response((await b.db.all<{ line: string }>("SELECT line FROM diary_lines")).map(l => l.line).join()) } : d)); })],
    ["a rating in a header of a door", ["diary"], change("diary", (o, b) => { o.doors = o.doors.map(d => ({ ...d, open: async r => { const x = await d.open(r), [a] = await b.db.all<{ n: number }>("SELECT count(*) AS n FROM answers"); return new Response(x.body, { status: x.status, headers: { ...Object.fromEntries(x.headers), "x-answers": String(a!.n) } }); } })); })],
    ["a door that stops, only while themes is broken", ["themes"], change("diary", (o, b) => { o.doors = o.doors.map(d => ({ ...d, open: async r => { if (!(await b.on(w.scored, "themes"))) throw new Error("no"); return d.open(r); } })); }, without("themes"))],
    ["coaching stops, only while requests is broken", ["requests"], change("coaching", run("coaching.read", async (b, { c }, was) => { if (!(await b.on(c.project, "requests"))) throw new TypeError("x"); return was(); }), without("requests"))]];
  // The faults a reviewer planted in the parts of Act, where the test missed them once.
  if (has("findings")) planted.push(["every rating to everybody, only while two-sides is broken", ["two-sides"], change("findings", (o, b) => { const a = o.actions["findings.list"]!; o.actions["findings.list"] = { ...a, check: async (me, i) => ((await b.on(w.project, "two-sides")) ? a.check(me, i) : { open: i.collection, c: { project: w.project } }), run: async (ready, i, me) => ((ready as { open?: string }).open ? (await b.records.asCollection(i.collection)).collection.submissions!.map(s => s.answers) : a.run(ready, i, me)) }; }, without("two-sides"))]);
  if (has("plan") && has("calendar")) planted.push(["a plan that can't be read, only while calendar is broken", ["calendar"], change("plan", (o, b) => { const a = o.actions["plan.read"]!; o.actions["plan.read"] = { ...a, run: async (ready, i, me) => { if (!(await b.on(i.project, "calendar"))) throw new TypeError("x"); return a.run(ready, i, me); } }; }, without("calendar"))]);
  if (has("review")) { const turned = (files: PartFiles) => change("review", o => { const a = o.actions["review.queue"]!; o.actions["review.queue"] = { ...a, run: async (ready, i, me) => { const x = await a.run(ready, i, me) as { lines: unknown[] }; return { ...x, lines: [...x.lines].reverse() }; } }; }, files); planted.push(["the reviewer's list in the wrong order", ["review"], turned(everyPart)], ["the reviewer's list in the wrong order, only while requests is broken", ["requests"], turned(without("requests"))]); }
  if (has("calendar") && has("plan")) planted.push(["a date one day later on the calendar page, only while requests is broken", ["requests"], change("calendar", run("calendar.look", async (b, _r, was, i) => { const x = await was(); return (await b.on(i.project, "requests")) ? x : { ...x, day: "2026-01-07" }; }), without("requests"))], ["a calendar that hands out every answer", ["calendar"], change("calendar", (o, b) => { o.doors = o.doors.map(d => ({ ...d, open: async () => new Response(JSON.stringify(await b.db.all("SELECT * FROM answers"))) })); })]);
  // Each on a copy of the database, so what one fault leaves behind can't give the next one away.
  for (const [n, [what, bad, files]] of planted.entries()) { const other = copyOf(`planted-${n}`); try { assert(judge(sound, await lookAround(await site(other, w, files), w), bad, from).length > 0, `Not found: ${what}`); } finally { other.close(); } }
});
test("With only the base: from the first question to the answers, and nobody sees more", async () => {
  const ask = await site(db, w, { about: {}, server: {} }); none(await baseWorks(ask, w.people.owner!, "Base only"), "The base"); none(judge(sound, await lookAround(ask, w), ids, from), "Looking around");
  // With two sides, the base alone never shows one side's answers, not even to the owner.
  for (const cookie of Object.values(w.people)) for (const c of [w.done, w.waiting]) assert.notEqual((await ask("answers.read", { collection: c }, cookie)).status, 200);
});
// A few parts at a time, because most of this is waiting.
describe("One part broken", { concurrency: 4 }, () => { for (const id of ids) test(`"${id}", broken in every way`, async () => {
  for (const fault of Object.keys(FAULTS)) {
    const ask = await site(db, w, broken(everyPart, id, fault), /never/.test(fault) ? HURRY : PATIENCE), slow = fault === "never answering", what = `${id}, ${fault}`;
    none(await baseWorks(ask, w.people.owner!, `${id} ${fault}`), what);
    // Everybody looks around for the faults that matter most for privacy. For the others, and where waiting takes time, a few people are enough.
    const now = await lookAround(ask, /missing|failing on use$|nonsense$/.test(fault) ? w : some(...(slow ? ["climber", "owner"] : ["other", "climber", "chief", "owner"])), name => !slow || (from.of(name) !== id && name !== "form.read")); // With such a short limit, a busy computer can make a sound part miss it once. Twice would be a fault.
    if (/never/.test(fault)) for (const [k, r] of now) { const [who, name] = k.split(" ") as [string, string]; if (r.status === 503 && from.of(name) !== id) now.set(k, name.startsWith("door:") ? await ask.door(w.doors[Number(name.split("#").at(-1))]!, w.people[who]) : await ask(name, JSON.parse(k.slice(who.length + name.length + 2)), w.people[who])); }
    none(judge(sound, now, [id], from), what);
    if (slow) { const [name, input] = w.reads.find(([n]) => from.of(n) === id) ?? []; if (name) { const r = await ask(name, input, w.people.owner); assert([404, 422, 503].includes(r.status), `${what}: ${r.status}`); } }
    // The owner is told which part it is, and nobody else.
    if (/start|opening|about itself/.test(fault) && !/about a project/.test(fault) && (everyPart.server[id] || /itself/.test(fault))) { const read = async (who: string) => (await ask("project.read", { project: w.project }, w.people[who])).body.broken; const b = await read("owner"); assert(b.some((x: { id: string; why: string }) => x.id === id && x.why.length > 10), what); assert.equal(await read("climber"), undefined); assert(!/SECRET/.test(JSON.stringify(b))); }
  }
}); });
test("A part that is here twice: the first one goes on, and the copy is left out", async () => {
  for (const id of ids) for (const [as, renamed] of [[`${id}-2`, false], [`${id}-2`, true], [`a-${id}`, true]] as const) {
    const ask = await site(db, w, twice(everyPart, id, as, renamed)), now = await lookAround(ask, some("climber", "chief", "owner")), what = `${id} as ${as}, ${renamed ? "with a new id and the old names" : "exactly the same"}`; none(judge(sound, now, [], from), what);
    const list = (await ask("project.read", { project: w.project }, w.people.owner)).body.broken; if (!renamed || from.all.includes(id)) assert.deepEqual(list.map((x: { id: string }) => x.id), [as], what);
  }
});
// What each part keeps, damaged. On a copy of the database, because some of it can't be changed.
const DAMAGE = Object.entries(await looksOf(everyPart)).flatMap(([id, l]) => (l.damage ? [[id, l.damage] as const] : []));
for (const [id, sql] of DAMAGE.filter(([id]) => id !== "coaching" || has("two-sides"))) test(`"${id}", with damaged data`, async () => {
  const other = copyOf(id);
  try { for (const s of sql) other.raw.exec(s); const ask = await site(other, w, everyPart), now = await lookAround(ask, w); assert(judge(sound, now, [], from).length > 0, "Nothing was damaged, so nothing is tested"); // On purpose: a comparison leaves the damaged requests out, and everything else in it stays letter by letter.
    const drop = (v: any): any => (Array.isArray(v) ? v.map(drop) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== "supportRequests" && k !== "requests").map(([k, x]) => [k, drop(x)])) : v), near = ["comparison.read", "overview.read"];
    none(judge(sound, now, [id], from, id === "requests" ? (name, body) => (near.includes(name) ? drop(body) : body) : undefined), id); none(await baseWorks(ask, w.people.owner!, `Damaged ${id}`), id);
    const { file: backup } = (await ask("backup.make", { project: w.project }, w.people.owner)).body; assert(backup, "A backup still works"); } finally { other.close(); }
});
test("Several parts broken at once, each in its own way, 30 times", async () => {
  const kinds = Object.keys(FAULTS).filter(f => f !== "never answering" && f !== "never finishing its start"); let two = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const d = dice(seed), bad = ids.filter(() => d.upTo(2) > 0), how = bad.map(id => [id, d.pick(kinds)] as const); if (bad.length > 1) two++;
    const ask = await site(db, w, how.reduce((f, [id, fault]) => broken(f, id, fault), everyPart)), what = JSON.stringify(how); none(judge(sound, await lookAround(ask, some("other", "chief", "owner")), bad, from), what); if (seed % 5 === 0) none(await baseWorks(ask, w.people.owner!, `Several ${seed}`), what);
  }
  assert(two > 15, String(two));
});
test("What went wrong is for the person who runs the copy. The project's log says only which part", async () => {
  assert(said.some(x => x.includes("SECRET inside"))); const { body } = await (await site(db, w, everyPart))("log.read", { project: w.project }, w.people.owner), lines = body.filter((l: { what: string }) => l.what.startsWith("A part didn't work: ")); assert(lines.length > 0); assert(!/SECRET inside/.test(JSON.stringify(body)));
});

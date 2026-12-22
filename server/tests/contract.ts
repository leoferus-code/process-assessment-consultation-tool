// The database tests. The same list runs on SQLite in Node.js and on D1 inside Cloudflare's runtime (see node.test.ts and cloudflare.test.ts).
// Every subject here is made up.
import assert from "node:assert/strict";
import { compare, questionsFor, scoreOne, teamFacts } from "../../engine/src/index.ts";
import type { Answers, Collection, Template } from "../../engine/src/index.ts";
import { dice, fillIn, makeProject } from "../../engine/tests/anything.ts";
import { need } from "../src/ports.ts";
import type { Database } from "../src/ports.ts";
import { Changed, openRecords, Refused } from "../src/records.ts";
import { prepare, STEPS } from "../src/tables.ts";

const choir = (): Template => ({
  schema: "pact-template/0.3", id: "choir", version: "1.0.0", identity: { name: "Choir check" }, privacy: { minGroup: 2 }, collection: { release: { by: "leader", when: "manual" } }, comparison: { direction: { value: "singer", minus: "leader" } },
  organization: { teams: [{ id: "high", label: "High voices" }], roles: [{ id: "leader", label: "Leader", team: "high" }, { id: "singer", label: "Singer", team: "high" }], perspectives: [{ id: "leader", label: "Leader's ear", role: "leader" }, { id: "singer", label: "Own ear", role: "singer" }] },
  stages: [{ id: "early", label: "Early" }, { id: "late", label: "Late" }],
  scales: [{ id: "four", default: true, options: [{ value: "1", label: "Rarely", points: 1 }, { value: "4", label: "Always", points: 4 }, { value: "?", label: "Not sure", missing: "not_sure" }, { value: "no", label: "Doesn't apply", missing: "not_applicable" }, { value: "-", label: "Not heard", missing: "not_observed" }] }],
  sections: [{ id: "sound", name: "Sound", weight: 100 }],
  items: [...["a", "b", "c", "d", "e"].map(id => ({ id, text: `Question ${id}`, section: "sound", type: "rating" })), { id: "f", text: "Anything else?", type: "text" }, { id: "g", text: "Concerts sung", type: "number", min: 0 }, { id: "h", text: "For later", section: "sound", type: "rating", hiddenAt: ["early"] }],
  rules: [{ id: "levels", kind: "band", appliesTo: ["overall"], explain: "Good from 80.", bands: [{ band: "good", from: 80 }, { band: "fair", below: 80 }] }],
}) as Template;
const bump = (t: Template, version: string, change: (t: Template) => void) => { const n = structuredClone(t); n.version = version; change(n); return n; };

export async function start(db: Database) {
  await prepare(db);
  let clock = Date.parse("2026-12-21T10:00:00.123Z"), id = 0;
  return openRecords(db, { now: () => new Date((clock += 1000)), newId: () => `id${++id}` });
}
type Records = Awaited<ReturnType<typeof start>>;
async function sendOne(r: Records, collection: string, who: { role?: string; perspective?: string; person?: string; stage?: string }, answers: Parameters<Records["saveDraft"]>[2], notes?: Record<string, string>) {
  const form = await r.startForm({ collection, ...who }), revision = await r.saveDraft(form, 1, answers, notes);
  await r.sendForm(form, revision);
  return form;
}
const leader = { role: "leader", perspective: "leader" }, singer = { role: "singer", perspective: "singer" }, all4 = { a: "4", b: "4", c: "4", d: "4", e: "4", h: "4" };

export const cases: Record<string, (db: Database, raw: unknown) => Promise<void>> = {
  "Setting up twice changes nothing, and a newer database is refused": async db => {
    assert.equal(await prepare(db), STEPS.length); assert.equal(await prepare(db), STEPS.length);
    await db.batch([{ sql: "INSERT INTO steps (step, at) VALUES (99, 'x')" }]);
    await assert.rejects(prepare(db), /newer version of PACT/);
  },
  "A group of changes happens whole, or not at all": async db => {
    await prepare(db);
    const add = (id: string) => ({ sql: "INSERT INTO projects (id, name, version, created) VALUES (?, 'x', '1', 'x')", values: [id] });
    await assert.rejects(db.batch([add("one"), add("two"), add("one")]));
    assert.deepEqual(await db.all("SELECT id FROM projects"), []);
    assert.deepEqual(await db.batch([add("one"), add("two")]), [1, 1]);
  },
  "Records must point at something real": async db => {
    await prepare(db);
    await assert.rejects(db.batch([{ sql: "INSERT INTO collections (id, project, version, details, created) VALUES ('c', 'nobody', '1', '{}', 'x')" }]));
  },
  "A broken template is refused, and nothing is saved": async db => {
    const r = await start(db), bad = choir(); bad.items![0]!.section = "nowhere";
    await assert.rejects(r.createProject("X", bad), (e: Error) => e instanceof Refused && /section that doesn't exist/.test(e.message));
    assert.deepEqual(await db.all("SELECT * FROM projects"), []);
  },
  "From a form to a comparison, with drafts left out": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir()), c = await r.openCollection({ project: p, label: "Spring", groups: [{ by: "hall", name: "North" }] });
    const draft = await r.startForm({ collection: c, ...singer }); await r.saveDraft(draft, 1, { a: "1" });
    await sendOne(r, c, leader, { ...all4, a: "4", b: "-", f: "Lovely" }, { a: "Heard twice" });
    const before = await r.asCollection(c), waiting = compare(before.kit, before.collection);
    assert.deepEqual([waiting.status, waiting.excluded, waiting.rows[0]!.raw.singer], ["waiting", [{ perspective: "singer", reason: "Not sent yet." }], null]);
    assert(!JSON.stringify(before.collection.submissions!.find(s => s.perspective === "singer")).includes('"a"'));
    await assert.rejects(r.release(c), /Every form must be sent/);
    await r.sendForm(draft, 2); await r.release(c);
    const after = await r.asCollection(c), done = compare(after.kit, after.collection);
    assert.deepEqual([done.status, done.rows[0]!.gap, done.rows[1]!.gap, after.collection.released, after.collection.submissions!.find(s => s.perspective === "leader")!.evidence], ["compared", -3, null, true, { a: "Heard twice" }]);
    await assert.rejects(r.startForm({ collection: c, ...singer }), /released/);
  },
  "All six reasons for a missing answer stay apart": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir()), c = await r.openCollection({ project: p, label: "Spring" });
    const f = await sendOne(r, c, { ...leader, stage: "early" }, { a: "?", b: "no", c: "-", d: { missing: "skipped" }, g: 0 }), saved = await r.answers(f);
    assert.deepEqual(Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, v.missing])), { a: "not_sure", b: "not_applicable", c: "not_observed", d: "skipped", e: "unanswered", f: "unanswered", g: null, h: "hidden" });
    assert.equal(saved.g!.value, 0);
  },
  "Two people saving at once: the second is told, and nothing is lost": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir()), c = await r.openCollection({ project: p, label: "Spring" }), f = await r.startForm({ collection: c, ...leader });
    await r.saveDraft(f, 1, { a: "4" });
    await assert.rejects(r.saveDraft(f, 1, { a: "1" }), Changed); await assert.rejects(r.sendForm(f, 1), Changed);
    assert.deepEqual((await r.readForm(f)).answers, { a: "4" });
    const both = await Promise.allSettled([r.saveDraft(f, 2, { a: "1" }), r.saveDraft(f, 2, { a: "4" })]);
    assert.deepEqual(both.map(x => x.status).sort(), ["fulfilled", "rejected"]);
  },
  "Sent answers can't be changed, not even by a direct command": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir()), c = await r.openCollection({ project: p, label: "Spring" }), f = await sendOne(r, c, leader, all4);
    await assert.rejects(r.saveDraft(f, 3, { a: "1" }), Changed);
    for (const sql of ["UPDATE answers SET value = '\"1\"'", "DELETE FROM answers", "UPDATE versions SET body = '{}'"]) await assert.rejects(db.batch([{ sql }]), /can not be changed/);
    assert.equal((await r.answers(f)).a!.value, "4");
  },
  "Opening a form again takes the release back": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir()), c = await r.openCollection({ project: p, label: "Spring" }), f = await sendOne(r, c, leader, all4);
    await sendOne(r, c, singer, all4); await r.release(c); await r.reopenForm(f);
    const { collection } = await r.asCollection(c);
    assert.deepEqual([collection.released, collection.submissions!.find(s => s.perspective === "leader")!.answers], [false, {}]);
    const again = await r.readForm(f); await r.sendForm(f, await r.saveDraft(f, again.revision, { ...all4, a: "1" }));
    assert.equal((await r.answers(f)).a!.value, "1");
  },
  "A new version never rewrites an old result": async db => {
    const one = choir(), r = await start(db), p = await r.createProject("Choir", one), old = await r.openCollection({ project: p, label: "Spring" });
    await sendOne(r, old, leader, { ...all4, a: "1", b: "1" });
    const score = async (c: string) => { const { kit, responses } = await r.asResponses([c]), s = scoreOne(kit, responses[0]!.answers, responses[0]!.stage); return [kit.version, Math.round(s.overall!), s.level]; };
    const before = await score(old); assert.deepEqual(before, ["1.0.0", 75, "fair"]);
    const report = await r.freezeReport({ project: p, title: "Spring", kind: "score", collections: [old], result: before });
    const strict = (t: Template) => { (t.rules![0] as { bands: { from?: number; below?: number }[] }).bands = [{ band: "good", from: 70 } as never, { band: "fair", below: 70 } as never]; };
    await assert.rejects(r.publishVersion(p, bump(one, "1.0.1", strict)), /first or second number/);
    await assert.rejects(r.publishVersion(p, bump(one, "1.0.0", strict)), /must be higher/);
    await r.publishVersion(p, bump(one, "1.1.0", strict));
    const fresh = await r.openCollection({ project: p, label: "Summer" }); await sendOne(r, fresh, leader, { ...all4, a: "1", b: "1" });
    assert.deepEqual([await score(old), await score(fresh)], [before, ["1.1.0", 75, "good"]]);
    await assert.rejects(r.asResponses([old, fresh]), /different versions/);
    const kept = await r.readReport(report); assert.deepEqual([kept.result, kept.versions, kept.engine.split(".").length], [before, ["1.0.0"], 3]);
    await assert.rejects(db.batch([{ sql: "UPDATE reports SET body = '{}'" }]), /can not be changed/);
    await r.useVersion(p, "1.0.0"); assert.deepEqual([(await r.template(p)).version, await score(fresh)], ["1.0.0", ["1.1.0", 75, "good"]]);
  },
  "New words need a person to confirm they ask the same thing": async db => {
    const one = choir(), r = await start(db), p = await r.createProject("Choir", one), words = bump(one, "1.0.1", t => { t.items![0]!.text = "Better words"; });
    await assert.rejects(r.publishVersion(p, words), /Please confirm.*: a\./);
    await r.publishVersion(p, words, true); assert.equal((await r.template(p)).version, "1.0.1");
  },
  "Two rounds with different questions share only what both ask": async db => {
    const one = choir(), r = await start(db), p = await r.createProject("Choir", one), x = await r.openCollection({ project: p, label: "1", round: 1 });
    await r.publishVersion(p, bump(one, "2.0.0", t => { t.items = [...t.items!.filter(i => i.id !== "b"), { id: "z", text: "New", type: "text" }]; }));
    const y = await r.openCollection({ project: p, label: "2", round: 2 }), s = await r.sharedBetween(x, y);
    assert.deepEqual([s.versions, s.shared.join(""), s.apart], [["1.0.0", "2.0.0"], "acdefgh", ["b", "z"]]);
  },
  "An anonymous project keeps no person and no exact time": async db => {
    const t: Template = { schema: "pact-template/0.3", id: "open-door", version: "1.0.0", identity: { name: "Open door" }, privacy: { anonymous: true, matchAcrossRounds: false, minGroup: 5 }, items: [{ id: "q", text: "What helped?", type: "text" }] };
    const r = await start(db), p = await r.createProject("Open door", t), c = await r.openCollection({ project: p, label: "June" });
    await assert.rejects(r.startForm({ collection: c, person: "me" }), /anonymous/);
    const f = await r.startForm({ collection: c });
    await r.askForHelp(f, { item: "q", type: "help", request: "A quiet room" });
    await r.sendForm(f, await r.saveDraft(f, 1, { q: "The people" }));
    assert.deepEqual([(await r.readForm(f)).sent, (await r.asResponses([c])).responses], ["2026-12-21", [{ role: "", date: "2026-12-21", answers: { q: "The people" } }]]);
    assert(!/T10:/.test(JSON.stringify([await db.all("SELECT * FROM forms"), await db.all("SELECT * FROM requests"), await db.all("SELECT * FROM history")])));
  },
  "Words are kept letter for letter, whatever they hold": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir()), c = await r.openCollection({ project: p, label: "Ñ '\"; DROP TABLE forms; --" }), text = "  \"It's\" <b>ok</b>\n'); DELETE FROM answers; -- 😀 さくら \\u0000 $[0]  ";
    const f = await sendOne(r, c, leader, { ...all4, f: text }, { a: text }), saved = await r.answers(f);
    assert.deepEqual([saved.f!.value, saved.a!.note], [text, text]);
  },
  "Findings, actions and decisions: sourced, kept, and never overwritten": async db => {
    const r = await start(db), p = await r.createProject("Choir", choir());
    await assert.rejects(r.addFinding({ project: p, observation: "Quiet", sources: [] }), /names no source/);
    const f = await r.addFinding({ project: p, observation: "Quiet", sources: ["Question a, 4 forms"] });
    await assert.rejects(r.addAction({ project: p, text: "Sing out", source: "magic" }), Refused);
    const a = await r.addAction({ project: p, text: "Sing out", source: "own", finding: f, due: "2026-12-31", baseline: { met: 1, of: 4 } });
    await r.setStatus(a, "completed", "Done at rehearsal");
    await assert.rejects(r.addReview({ action: a, decision: "met", reason: "Felt better" }), /needs a count/);
    await r.addReview({ action: a, decision: "inconclusive", reason: "Too few" }); await r.addReview({ action: a, decision: "met", reason: "Counted", met: 4, of: 4 });
    assert.deepEqual([(await r.history(a)).map(h => h.status), (await r.notes(p, "review", a)).map(n => n.decision), (await r.notes(p, "action", f)).length], [["open", "completed"], ["inconclusive", "met"], 1]);
    await assert.rejects(db.batch([{ sql: "UPDATE history SET status = 'x'" }]), /can not be changed/);
    const other = await r.createProject("Other", choir()); await assert.rejects(r.addAction({ project: other, text: "x", source: "own", finding: f }), /another project/);
  },
  "What isn't connected says so, and nothing else stops": async db => {
    assert.equal(need({ database: db }, "database", "The database"), db);
    assert.throws(() => need({ database: db }, "assistant", "AI"), /AI isn't connected.*Everything else keeps working/);
  },
  "Twenty made-up subjects give the same results from the database as without it": async db => {
    const r = await start(db);
    let compared = 0, scored = 0;
    for (let seed = 101; seed <= 120; seed++) {
      const kit = makeProject(seed), d = dice(seed), p = await r.createProject(`Project ${seed}`, kit), c = await r.openCollection({ project: p, label: "Round 1" }), direct: NonNullable<Collection["submissions"]> = [], forms: { answers: Answers; stage: string | undefined }[] = [];
      const sides = kit.organization?.perspectives || [], roles = kit.organization?.roles || [];
      for (const n of [...Array(sides.length || 1 + d.upTo(4)).keys()]) {
        const side = sides[n], stage = !side && kit.stages?.length ? d.pick(kit.stages).id : undefined, role = side?.role ?? (roles.length ? d.pick(roles).id : undefined), answers = fillIn(kit, seed * 7 + n, questionsFor(kit, { stage }));
        await sendOne(r, c, { ...(role ? { role } : {}), ...(side ? { perspective: side.id } : {}), ...(stage ? { stage } : {}) }, answers);
        const plain = Object.fromEntries(Object.entries(answers).filter(([, v]) => v !== undefined && !(Array.isArray(v) ? !v.length : typeof v === "object"))) as Answers;
        if (side) direct.push({ perspective: side.id, state: "submitted", answers: plain }); forms.push({ stage, answers: plain });
      }
      const back = await r.asResponses([c]); assert.deepEqual(back.kit, kit);
      back.responses.forEach((x, n) => { const s = scoreOne(kit, x.answers, x.stage); if (s.overall !== null) scored++; assert.deepEqual(s, scoreOne(kit, forms[n]!.answers, forms[n]!.stage), `project ${seed}`); });
      if (kit.comparison) { compared++; assert.deepEqual(compare(kit, (await r.asCollection(c)).collection).rows, compare(kit, { id: c, submissions: direct }).rows, `project ${seed}`); }
      teamFacts(kit, back.responses);
    }
    assert(compared > 3 && scored > 5, `${compared} compared, ${scored} scored`);
  },
};

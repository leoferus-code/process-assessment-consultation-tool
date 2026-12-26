import assert from "node:assert/strict";
import { test } from "node:test";
import { sqliteDatabase } from "../../../server/src/database-sqlite.ts";
import { join, keeper, open, shifts } from "../../../server/tests/door.ts";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import type { Crew } from "../../../server/tests/who.ts";
import { whenHere } from "../../../server/tests/needs.ts";

test("only those who may see a result see what stands out in it", () => withCrew(async w => {
  const c = { collection: w.done }, { finding } = await w.site.ok("findings.save", { ...c, observation: "SECRET words" }, w.lead), p = { project: w.project, finding };
  await onlyThese(w, ["findings"], { "findings.rounds": [{ project: w.project }, ["other", "climber", "lead", "farLead", "chief", "clerk", "owner"]], "findings.list": [c, ["climber", "lead", "owner"]], "findings.save": [{ ...c, observation: "x" }, ["lead", "owner"]], "findings.source": [{ ...p, source: "none" }, ["lead", "owner"]], "findings.confirm": [{ ...p, check: "x", on: true }, ["lead", "owner"]], "findings.drop": [p, ["lead", "owner"]] });
  // Only rounds they may open are counted. For anybody else, there is nothing to count.
  const urgent = async (who: string) => (await w.site.ok("findings.rounds", { project: w.project }, who)).rounds.map((r: { id: string }) => r.id); assert.deepEqual([await urgent(w.lead), await urgent(w.climber), await urgent(w.farLead), await urgent(w.chief), await urgent(w.other)], [[w.done], [w.done], [], [], []]);
}));
test("PACT's own findings come with their numbers, and nothing shows before the results are out", whenHere("two-sides"), () => withCrew(async w => {
  const { site } = w, d = await site.ok("findings.list", { collection: w.done }, w.climber); assert.deepEqual([d.out, d.write], [true, false]);
  const open = await w.round(); await w.fill(w.lead, open, "seen", "1"); assert.equal((await site.send("findings.list", { collection: open }, w.climber)).status, 404);
  assert.deepEqual((await site.ok("findings.list", { collection: open }, w.lead)).findings, []); assert.equal((await site.send("findings.save", { collection: open, observation: "x" }, w.lead)).status, 422);
  // Opening a form again takes the release back, and the findings with it.
  await site.ok("findings.save", { collection: w.done, observation: "SECRET" }, w.lead); await site.ok("form.reopen", { collection: w.done, perspective: "seen" }, w.lead); assert.equal((await site.send("findings.list", { collection: w.done }, w.climber)).status, 404); assert.deepEqual((await site.ok("findings.list", { collection: w.done }, w.lead)).findings, []);
}));
test("advice waits for a source, and the source must be the project's own", () => withCrew(async w => {
  const { site, project } = w, kit = await site.ok("template.read", { project }, w.owner); await site.ok("template.publish", { project, template: { ...kit, version: "1.1.0", sources: [{ id: "book", title: "The book", status: "approved", date: "2026-01-01" }] } }, w.owner);
  const { finding } = await site.ok("findings.save", { collection: w.done, observation: "Ropes were wet", guess: "It rained", next: "Dry them" }, w.lead), read = async () => (await site.ok("findings.list", { collection: w.done }, w.lead)).findings.find((f: { id: string }) => f.id === finding), before = await read();
  assert.deepEqual([before.next.usable, before.missing, before.guesses, JSON.stringify(before.known).includes("rained")], [false, ["source"], ["It rained"], false]);
  assert.equal((await site.send("findings.source", { project, finding, source: "another" }, w.lead)).status, 422); await site.ok("findings.source", { project, finding, source: "book", where: "page 3" }, w.lead);
  const now = await read(); assert.deepEqual([now.next.usable, now.missing, now.sources], [true, [], [{ title: "The book", where: "page 3" }]]);
  await site.ok("findings.drop", { project, finding }, w.lead); assert.equal(await read(), undefined);
  await assert.rejects(w.db.batch([{ sql: "UPDATE findings_saved SET body = '{}'" }]), /can not be changed/);
}));
test("with scores: fixes and dashboard questions, only for those who may see the team reports", whenHere("scores"), async () => {
  const db = sqliteDatabase(":memory:");
  try {
    const site = await open(db, db.raw), owner = await keeper(site), t = shifts({ briefs: [{ id: "low", label: "Weakest", nextStep: "Look closer", rules: [{ id: "weak", kind: "flag", scope: "section", explain: "Below half.", when: { all: [{ score: { lt: 50 } }, { validResponses: { gte: 3 } }] }, then: { finding: "weak" } }] }] }), { project } = await site.ok("project.create", { name: "S", template: t }, owner), { collection } = await site.ok("collection.open", { project, label: "June" }, owner), { key: hand } = await site.ok("link.make", { collection, role: "hand" }, owner), { key: head } = await site.ok("link.make", { collection, role: "head" }, owner);
    for (const [link, x, y] of [[head, "1", "2"], [hand, "1", "2"], [hand, "2", "1"], [hand, "1", "1"], [hand, "2", "2"]] as const) { const { key } = await site.ok("form.begin", { link }), { revision } = await site.ok("form.save", { key, revision: 1, answers: { x, y } }); await site.ok("form.send", { key, revision }); }
    const chief = await join(site, owner, project, "head", { role: "head", reach: "all" }), staff = await join(site, owner, project, "hand", { role: "hand", reach: "all" }, false); await site.ok("collection.release", { collection }, owner);
    const d = await site.ok("findings.list", { collection }, chief), weak = d.findings.find((f: { known: { rule?: { id: string } } }) => f.known.rule?.id === "weak");
    assert.deepEqual([weak.known.state, weak.known.evidence.answered >= 3, weak.next, weak.known.version], ["found", true, { text: "Look closer", by: "pact", cites: [{ rule: "weak" }], usable: true }, "1.0.0"]);
    assert.equal((await site.send("findings.list", { collection }, staff)).status, 404);
    assert.equal((await site.send("findings.save", { collection, observation: "One person", answered: 1 }, chief)).status, 422);
    await site.ok("parts.switch", { project, part: "scores", on: false }, owner); assert.deepEqual((await site.ok("findings.list", { collection }, chief)).findings, []);
  } finally { db.close(); }
});

// ---------- Found by the reviewer ----------
const noRatings = async (w: Crew) => { const t = await w.site.ok("template.read", { project: w.project }, w.owner); await w.site.ok("template.publish", { project: w.project, wordingConfirmed: true, template: { ...t, version: "2.0.0", rules: [{ id: "gap", kind: "gap", between: "perspectives", explain: "x", levels: [{ gap: 1, finding: "apart" }] }], privacy: { ...t.privacy, access: t.privacy.access.map((a: { role: string }) => (a.role === "climber" ? { role: "climber", may: ["fill-form", "own-coaching"] } : a.role === "lead" ? { role: "lead", may: ["fill-form", "coaching"] } : a)) } } }, w.owner); return w.finish("1", w.climber); };
test("a rating shows only to those who may open the comparison, wherever it could show", whenHere("two-sides", "coaching", "plan", "followup"), () => withCrew(async w => {
  const collection = await noRatings(w), c = { collection }, { site } = w, p = { project: w.project }, all = (await site.ok("findings.list", c, w.owner)).findings; assert(all.some((f: { known: { evidence?: { sides?: unknown } } }) => f.known.evidence?.sides), "the owner sees it"); const { finding } = await site.ok("findings.save", { ...c, observation: "In words" }, w.lead);
  // Kept by the owner with a task, so it is saved with its ratings.
  const { plan } = await site.ok("plan.start", { ...p, name: "P", zone: "UTC", day: "2026-03-01", ...c }, w.owner); await site.ok("plan.add", { ...p, plan, tasks: [{ text: "T", status: "completed", order: 1, origin: { from: "own" }, findings: [all[0].id] }] }, w.owner); const kept = (await site.ok("plan.read", { ...p, plan }, w.owner)).tasks[0];
  for (const who of [w.climber, w.lead]) {
    assert.equal((await site.send("comparison.read", c, who)).status, 404); const d = await site.ok("findings.list", c, who); assert.deepEqual([d.ratings, d.findings.map((f: { id: string }) => f.id)], [false, [finding]]);
    assert.equal((await site.ok("coaching.talk", c, who)).first, null); for (const id of [all[0].id, kept.findings[0]]) assert.equal((await site.ok("plan.finding", { ...p, finding: id }, who)).finding, null); assert.equal((await site.ok("followup.read", { ...p, task: kept.id }, who)).from, null);
  }
}));
test("a gap between groups stays \"check first\" until a person has confirmed every check", whenHere("scores"), async () => {
  const db = sqliteDatabase(":memory:");
  try {
    const site = await open(db, db.raw), owner = await keeper(site), checks = ["group-sizes", "question-overlap", "scoring"], t = shifts({ briefs: [{ id: "apart", label: "Apart", nextStep: "Talk it over", rules: [{ id: "between", kind: "gap", between: "groups", explain: "15 or more.", levels: [{ gap: 15, finding: "discuss" }], checkFirst: checks }] }] }), { project } = await site.ok("project.create", { name: "S", template: t }, owner), { collection } = await site.ok("collection.open", { project, label: "June" }, owner);
    for (const [role, forms] of [["head", [["4", "4"]]], ["hand", [["1", "2"], ["2", "1"], ["1", "1"], ["2", "2"], ["1", "2"]]]] as const) { const { key: link } = await site.ok("link.make", { collection, role }, owner); for (const [x, y] of forms) { const { key } = await site.ok("form.begin", { link }), { revision } = await site.ok("form.save", { key, revision: 1, answers: { x, y } }); await site.ok("form.send", { key, revision }); } } await site.ok("collection.release", { collection }, owner);
    const one = async () => (await site.ok("findings.list", { collection }, owner)).findings.find((f: { known: { rule?: { id: string } } }) => f.known.rule?.id === "between"), before = await one(); assert.deepEqual([before.known.state, before.next, before.checks], ["check-first", null, checks.map(id => ({ id, done: false }))]);
    const staff = await join(site, owner, project, "hand", { role: "hand", reach: "all" }, false), say = (check: string, on: boolean, who = owner) => site.send("findings.confirm", { project, finding: before.id, check, on }, who); assert.equal((await say("scoring", true, staff)).status, 404); assert.equal((await say("something-else", true)).status, 422);
    for (const c of checks.slice(0, 2)) assert.equal((await say(c, true)).status, 200); assert.equal((await one()).known.state, "check-first"); await say("scoring", true); const now = await one(); assert.deepEqual([now.known.state, now.next.text, now.next.usable], ["found", "Talk it over", true]); await say("scoring", false); assert.equal((await one()).known.state, "check-first", "taking a check back closes it again");
  } finally { db.close(); }
});

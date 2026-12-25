import assert from "node:assert/strict";
import { test } from "node:test";
import { sqliteDatabase } from "../../../server/src/database-sqlite.ts";
import { join, keeper, open, shifts } from "../../../server/tests/door.ts";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import { whenHere } from "../../../server/tests/needs.ts";

test("only those who may see a result see what stands out in it", () => withCrew(async w => {
  const c = { collection: w.done }, { finding } = await w.site.ok("findings.save", { ...c, observation: "SECRET words" }, w.lead), p = { project: w.project, finding };
  await onlyThese(w, ["findings"], { "findings.list": [c, ["climber", "lead", "owner"]], "findings.save": [{ ...c, observation: "x" }, ["lead", "owner"]], "findings.source": [{ ...p, source: "none" }, ["lead", "owner"]], "findings.drop": [p, ["lead", "owner"]] });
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

import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import type { Crew } from "../../../server/tests/who.ts";
import type { Database } from "../../../server/src/ports.ts";
import { whenHere } from "../../../server/tests/needs.ts";

// This project lets two people accept a plan and still see it differently.
const allow = async (w: Crew) => { const kit = await w.site.ok("template.read", { project: w.project }, w.owner); await w.site.ok("template.publish", { project: w.project, template: { ...kit, version: "1.1.0", modules: [...(kit.modules ?? []), { id: "coaching", enabled: true, settings: { contributingFactors: ["Different days"], guidedQuestions: ["What did you see?"], acknowledgment: { allowContinuedDisagreement: true } } }] } }, w.owner); };
const all = (w: Crew & { db: Database }) => w;

test("the talk opens for the two people and those who coach them. Only the two write", whenHere("two-sides"), () => withCrew(async w => {
  const c = { collection: w.done }, { finding } = await w.site.ok("coaching.finding", { ...c, observation: "SECRET", sources: ["x"] }, w.lead), inside = ["other", "climber", "lead", "farLead", "chief", "clerk", "owner"] as const, they = ["climber", "lead", "owner"] as const;
  await onlyThese(all(w), ["coaching"], { "coaching.read": [c, [...they]], "coaching.finding": [{ ...c, observation: "o", sources: ["s"] }, ["lead", "owner"]], "coaching.action": [{ ...c, finding, text: "t" }, [...they]], "coaching.rounds": [{ project: w.project }, [...inside]], "coaching.talk": [c, [...they]], "coaching.comment": [{ ...c, text: "x", revision: 99 }, [...they]], "coaching.factor": [{ ...c, text: "x", on: true }, [...they]], "coaching.end": [{ ...c, ending: "none", mark: "x" }, [...they]] });
  assert.deepEqual(await w.site.ok("coaching.rounds", { project: w.project }, w.chief), []); assert.equal((await w.site.send("coaching.comment", { ...c, text: "From outside", revision: 0 }, w.owner)).status, 422);
}));
test("neither person can change the other's comment, and every version is kept", whenHere("two-sides"), () => withCrew(async w => {
  const c = { collection: w.done }, read = async (who: string) => (await w.site.ok("coaching.talk", c, who)).people as { name: string; me: boolean; comment: { text: string; revision: number } | null }[];
  await w.site.ok("coaching.comment", { ...c, text: "Lead's view", revision: 0 }, w.lead); await w.site.ok("coaching.comment", { ...c, text: "Climber's view", revision: 0 }, w.climber); await w.site.ok("coaching.comment", { ...c, text: "Climber's new view", revision: 1 }, w.climber);
  assert.deepEqual((await read(w.climber)).map(p => [p.name, p.me, p.comment!.text]).sort(), [["climber", true, "Climber's new view"], ["lead", false, "Lead's view"]]); assert.equal((await w.site.ok("coaching.comment", { ...c, text: "Old page", revision: 1 }, w.climber)).changed, true); assert.equal((await w.site.send("coaching.comment", { ...c, text: "x", revision: 0, person: "lead" }, w.climber)).status, 422);
  assert.equal((await w.db.all("SELECT 1 FROM coaching_comments")).length, 3); await assert.rejects(w.db.batch([{ sql: "UPDATE coaching_comments SET text = 'x'" }]), /can not be changed/);
}));
test("accepting a plan and still seeing it differently, until the plan changes. Ratings stay as they are", whenHere("two-sides", "plan"), () => withCrew(async w => {
  await allow(w); const c = { collection: w.done }, { site } = w, before = JSON.stringify((await site.ok("comparison.read", c, w.lead)).rows), { plan } = await site.ok("plan.start", { project: w.project, name: "P", zone: "UTC", day: "2026-03-01", ...c }, w.lead), { tasks: [task] } = await site.ok("plan.add", { project: w.project, plan, tasks: [{ text: "Try it once", status: "open", order: 1, origin: { from: "own" } }] }, w.climber), talk = () => site.ok("coaching.talk", c, w.climber), one = await talk();
  assert.deepEqual([one.standing, one.plan.tasks[0].text, one.endings.length, one.pick, one.questions], ["not-talked", "Try it once", 3, ["Different days"], ["What did you see?"]]);
  await site.ok("coaching.end", { ...c, ending: "accept", mark: one.mark }, w.lead); assert.equal((await talk()).standing, "waiting"); await site.ok("coaching.end", { ...c, ending: "accept-differ", mark: one.mark }, w.climber); assert.equal((await talk()).standing, "agreed-differ");
  await site.ok("plan.status", { project: w.project, task, status: "completed" }, w.climber); assert.equal((await talk()).standing, "agreed-differ", "finishing a task changes nothing that was agreed");
  const t = (await site.ok("plan.read", { project: w.project, plan }, w.lead)).tasks[0]; await site.ok("plan.save", { project: w.project, task, base: t, mine: { ...t, text: "Try it every day" } }, w.lead); assert.equal((await talk()).standing, "plan-changed"); assert.match((await site.send("coaching.end", { ...c, ending: "accept", mark: one.mark }, w.lead)).body.error, /changed a moment ago/);
  await site.ok("coaching.factor", { ...c, text: "Different days", on: true }, w.climber); assert.equal((await site.send("coaching.factor", { ...c, text: "Different days", on: false }, w.lead)).status, 422); assert.equal(JSON.stringify((await site.ok("comparison.read", c, w.lead)).rows), before);
  await site.ok("parts.switch", { project: w.project, part: "plan", on: false }, w.owner); const off = await talk(); assert.deepEqual([off.plan, off.standing], [null, "plan-changed"]);
}));
test("coaching stays closed until the results are out. What was saved before stays readable for those who could read it", whenHere("two-sides"), () => withCrew(async w => {
  const c = { collection: await w.round() }, { site } = w; await w.fill(w.lead, c.collection, "seen", "1"); await w.fill(w.climber, c.collection, "own", "4");
  for (const [name, more] of [["coaching.finding", { observation: "o", sources: ["s"] }], ["coaching.talk", {}], ["coaching.comment", { text: "x", revision: 0 }], ["coaching.factor", { text: "x", on: true }], ["coaching.end", { ending: "not-yet", mark: "x" }]] as const) { assert.equal((await site.send(name, { ...c, ...more }, w.lead)).status, 422, name); assert([404, 422].includes((await site.send(name, { ...c, ...more }, w.climber)).status), name); }
  await w.db.batch([{ sql: "INSERT INTO notes (id, project, kind, about, body, made) VALUES ('old', ?, 'finding', NULL, ?, '2026-01-01')", values: [w.project, JSON.stringify({ project: w.project, collection: c.collection, observation: "Written earlier", sources: ["x"] })] }]); assert.equal((await site.ok("coaching.read", c, w.lead)).findings[0].observation, "Written earlier"); assert.equal((await site.send("coaching.read", c, w.climber)).status, 404);
  // Opening a form again takes the release back, and closes the talk. Nothing is lost.
  const d = { collection: w.done }; await site.ok("coaching.comment", { ...d, text: "Kept", revision: 0 }, w.climber); await site.ok("form.reopen", { ...d, perspective: "seen" }, w.lead); assert.notEqual((await site.send("coaching.talk", d, w.climber)).status, 200); assert.notEqual((await site.send("coaching.talk", d, w.lead)).status, 200); assert.equal((await w.db.all("SELECT 1 FROM coaching_comments")).length, 1);
}));

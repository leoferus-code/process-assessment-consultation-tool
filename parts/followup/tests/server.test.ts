import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import type { Crew } from "../../../server/tests/who.ts";
import { whenHere } from "../../../server/tests/needs.ts";

const setup = async (w: Crew, more = {}, collection?: string) => { const p = { project: w.project }, { plan } = await w.site.ok("plan.start", { ...p, name: "N", zone: "UTC", day: "2026-03-07", ...(collection ? { collection } : {}) }, w.owner), people = (await w.site.ok("plan.read", { ...p, plan }, w.owner)).people as { id: string; name: string }[], id = (n: string) => people.find(x => x.name === n)!.id, { tasks: [task] } = await w.site.ok("plan.add", { ...p, plan, tasks: [{ text: "SECRET step", status: "completed", order: 1, origin: { from: "own" }, ...more }] }, w.owner); return { p, plan: plan as string, task: task as string, id, t: { ...p, task } }; };

test("only those who may change the plan, and the one asked to check it, follow a task up", whenHere("plan"), () => withCrew(async w => {
  const { t, p, task, id } = await setup(w, {}, w.done), inside = ["other", "climber", "lead", "farLead", "chief", "clerk", "owner"] as const, they = ["climber", "lead", "owner"] as const;
  await onlyThese(w, ["followup"], { "followup.list": [p, [...inside]], "followup.read": [t, [...they]], "followup.check": [{ ...t, met: 5, of: 4 }, [...they]], "followup.decide": [{ ...t, check: "x", decision: "close", reason: "r" }, [...they]] });
  assert.deepEqual(await w.site.ok("followup.list", p, w.chief), []);
  // The one who owns a task isn't thereby allowed to see how it is judged. The one asked to check it is.
  const free = await setup(w, { owner: { person: id("lead") }, reviewer: id("chief") }); assert.equal((await w.site.send("followup.read", free.t, w.lead)).status, 404); assert.equal((await w.site.send("followup.read", free.t, w.chief)).status, 200); assert.equal((await w.site.ok("followup.list", p, w.chief)).length, 1); assert.notEqual(free.task, task);
}));
test("a finished task isn't proof. Then a look, a decision with its reason, and nothing is ever overwritten", whenHere("plan"), () => withCrew(async w => {
  const { t, p } = await setup(w, { baseline: { met: 6, of: 10 }, measure: { id: "m", text: "Sent in time" }, goal: { text: "Most", met: 8, of: 10 } }), { site } = w, read = () => site.ok("followup.read", t, w.owner);
  const a = await read(); assert.deepEqual([a.answers.done, a.answers.goal, a.answers.change, a.waits], [true, "not-checked", "not-checked", "check-undated"]); assert.equal((await site.send("followup.decide", { ...t, check: "x", decision: "close", reason: "Fine" }, w.owner)).status, 422);
  const { check } = await site.ok("followup.check", { ...t, met: 8, of: 10, same: true }, w.owner), b = await read(); assert.deepEqual([b.answers.goal, b.answers.change, b.answers.numbers.points, b.answers.numbers.small, b.answers.cause], ["met", "better", 20, true, "not-known"]);
  assert.equal((await site.send("followup.decide", { ...t, check, decision: "close", reason: " " }, w.owner)).status, 422); const next = await site.ok("followup.check", { ...t, note: "Nobody was there" }, w.owner); assert.match((await site.send("followup.decide", { ...t, check, decision: "adjust", reason: "Old" }, w.owner)).body.error, /newer look/);
  assert.equal((await site.send("followup.decide", { ...t, check: next.check, decision: "close", reason: "Enough" }, w.owner)).status, 422); await site.ok("followup.decide", { ...t, check: next.check, decision: "adjust", reason: "Look on another day" }, w.owner); const c = await read(); assert.deepEqual([c.answers.goal, c.checks.length, c.decided[0].reason], ["not-enough", 2, "Look on another day"]);
  await assert.rejects(w.db.batch([{ sql: "UPDATE followup_decisions SET reason = 'x'" }]), /can not be changed/); await assert.rejects(w.db.batch([{ sql: "DELETE FROM followup_checks" }]), /can not be changed/); assert.equal((await site.send("followup.check", { ...t, met: 3 }, w.owner)).status, 422); assert.equal((await site.ok("followup.list", p, w.owner)).length, 1);
}));
test("a page can't claim that something else is the same measure", whenHere("plan"), () => withCrew(async w => {
  const { t } = await setup(w, { baseline: { met: 6, of: 10 }, measure: { id: "sent in time", text: "Sent in time" } }); await w.site.ok("followup.check", { ...t, met: 9, of: 10, measure: "Sent in time" }, w.owner); assert.equal((await w.site.ok("followup.read", t, w.owner)).answers.change, "other-measure");
  assert.equal((await w.site.send("followup.check", { ...t, met: 9, of: 10, collection: "not-a-round" }, w.owner)).status, 404);
}));
test("without the plan nothing opens, and what was saved is still there afterwards", whenHere("plan"), () => withCrew(async w => {
  const { t, p } = await setup(w); await w.site.ok("followup.check", { ...t, met: 1, of: 2 }, w.owner); await w.site.ok("parts.switch", { ...p, part: "plan", on: false }, w.owner); assert.notEqual((await w.site.send("followup.read", t, w.owner)).status, 200); await w.site.ok("parts.switch", { ...p, part: "plan", on: true }, w.owner); assert.equal((await w.site.ok("followup.read", t, w.owner)).checks.length, 1);
}));

// ---------- Found by newcomers ----------
test("once somebody looked and decided, nothing asks for another look, until the day they chose or until it is done again", whenHere("plan", "review"), () => withCrew(async w => {
  const { t, p, task } = await setup(w), { site } = w, waits = async () => ((await site.ok("review.queue", p, w.owner)).lines as { about: string; reasons: string[] }[]).filter(l => l.about === `task ${task}`).flatMap(l => l.reasons), look = async () => (await site.ok("followup.check", { ...t, met: 1, of: 2 }, w.owner)).check as string; assert.deepEqual(await waits(), ["check-due"]);
  const check = await look(); assert.deepEqual(await waits(), ["goal-missed"]); assert.equal((await site.send("followup.decide", { ...t, check, decision: "continue", reason: "r", lookOn: "2020-01-01" }, w.owner)).status, 422); assert.equal((await site.send("followup.decide", { ...t, check, decision: "close", reason: "r", lookOn: "2099-01-01" }, w.owner)).status, 422);
  await site.ok("followup.decide", { ...t, check, decision: "continue", reason: "r", lookOn: "2099-01-01" }, w.owner); assert.deepEqual(await waits(), []); const r = await site.ok("followup.read", t, w.owner); assert.deepEqual([r.waits, r.task.lookOn, r.decided[0].lookOn], ["check-planned", "2099-01-01", "2099-01-01"]);
  await site.ok("followup.decide", { ...t, check: await look(), decision: "adjust", reason: "r" }, w.owner); assert.deepEqual(await waits(), []); assert.equal((await site.ok("followup.read", t, w.owner)).waits, null); for (const status of ["in progress", "completed"]) await site.ok("plan.status", { ...p, task, status }, w.owner); assert.deepEqual(await waits(), ["check-due"]);
}));

// ---------- Found by the reviewer ----------
test("when a round is opened again, the one asked to check a task reads as little as everybody else", whenHere("plan", "two-sides"), () => withCrew(async w => {
  const first = await setup(w), all = (await w.site.ok("plan.read", { ...first.p, plan: first.plan }, w.owner)).people as { id: string; name: string }[], idOf = (name: string) => all.find(y => y.name === name)!.id, { t, p } = await setup(w, { reviewer: idOf("chief"), owner: { person: idOf("other") } }, w.done), { site } = w, tried = async () => [(await site.send("followup.read", t, w.chief)).status, (await site.ok("followup.list", p, w.chief)).length, (await site.ok("plan.mine", p, w.other)).length, (await site.send("plan.status", { ...t, status: "completed" }, w.other)).status, (await site.send("followup.read", t, w.lead)).status];
  assert.deepEqual(await tried(), [200, 1, 1, 200, 200]); await w.db.batch([{ sql: "UPDATE collections SET released = NULL WHERE id = ?", values: [w.done] }]); assert.deepEqual(await tried(), [404, 0, 0, 404, 404]);
}));
test("a look keeps what it was compared with. A start that is corrected later changes no answer, and that is said", whenHere("plan"), () => withCrew(async w => {
  const { site } = w, { t, p, plan, task } = await setup(w, { baseline: { met: 3, of: 4 }, measure: { id: "m", text: "Knots" }, goal: { met: 4, of: 4 } }), read = async () => (await site.ok("followup.read", t, w.owner)), save = async (more: object) => { const now = (await site.ok("plan.read", { ...p, plan }, w.owner)).tasks[0]; await site.ok("plan.save", { ...t, base: now, mine: { ...now, ...more } }, w.owner); };
  await site.ok("followup.check", { ...t, met: 3, of: 4, same: true }, w.owner); const a = await read(); assert.deepEqual([a.answers.change, a.answers.goal, a.answers.changedSince, a.corrected], ["same", "missed", false, false]);
  await save({ baseline: { met: 1, of: 4 }, goal: { met: 2, of: 4 }, measure: { id: "m", text: "Radios" } }); const b = await read(); assert.deepEqual([b.answers.change, b.answers.goal, b.answers.numbers.before, b.answers.changedSince, b.corrected], ["same", "missed", { met: 3, of: 4 }, true, true]);
  // A new look compares with the new start, and the page still says that it was corrected afterward. The leaders' total doesn't count it.
  await site.ok("followup.check", { ...t, met: 3, of: 4, same: true }, w.owner); const c = await read(); assert.deepEqual([c.answers.change, c.answers.changedSince, c.corrected], ["better", false, true]); assert.equal(task, t.task);
}));
test("taking a task out keeps its looks and decisions, and nobody can add to them", whenHere("plan"), () => withCrew(async w => {
  const { site } = w, { t, p, plan } = await setup(w), { check } = await site.ok("followup.check", { ...t, met: 0, of: 4 }, w.owner); await site.ok("followup.decide", { ...t, check, decision: "adjust", reason: "Kept reason" }, w.owner); const now = (await site.ok("plan.read", { ...p, plan }, w.owner)).tasks[0]; await site.ok("plan.save", { ...t, base: now, mine: { ...now, removed: true } }, w.owner);
  const r = await site.ok("followup.read", t, w.owner); assert.deepEqual([r.task.removed, r.decided[0].reason, r.waits], [true, "Kept reason", null]); assert.equal((await site.send("followup.check", { ...t, met: 1, of: 4 }, w.owner)).status, 422); assert.equal((await site.send("followup.decide", { ...t, check, decision: "close", reason: "x" }, w.owner)).status, 422); assert.deepEqual((await site.ok("followup.list", p, w.owner)).map((x: { removed: boolean }) => x.removed), [true]);
}));

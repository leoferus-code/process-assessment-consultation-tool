// The action plan that a saved example describes, on the real server and without AI: four sources, three dates, a rejected draft, and two checks.
// It proves the lines "Action plan" and "Follow-up" of that example's expected-results.md.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { sqliteDatabase } from "../../../server/src/database-sqlite.ts";
import { prepare } from "../../../server/src/tables.ts";
import { keeper, open } from "../../../server/tests/door.ts";
import { whenHere } from "../../../server/tests/needs.ts";

const kits = new URL("../../../kits/", import.meta.url), found = readdirSync(kits).map(d => new URL(`${d}/template.json`, kits)).filter(f => existsSync(f)).map(f => JSON.parse(readFileSync(f, "utf8"))).filter(t => t.actions?.example?.milestones?.length === 3);
test("The plan an example describes runs to its second check without AI", whenHere("plan", "followup"), async () => {
  assert(found.length > 0, "at least one example describes a plan"); for (const template of found) {
  const db = sqliteDatabase(":memory:");
  try {
    await prepare(db); const site = await open(db, db.raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "The plan", template }, owner), p = { project }, { plan } = await site.ok("plan.start", { ...p, name: "The plan", zone: "America/New_York", day: "2026-03-02", time: "09:00" }, owner), at = { ...p, plan };
    const steps = template.actions.example.milestones as { after: { amount: number; unit: string }; task: string }[], after = (n: number) => ({ when: { after: { event: "start", ...steps[n]!.after } } });
    // The four sources: ready-made, written, from a file, and a draft that a person turns down.
    await site.ok("plan.add", { ...at, tasks: [{ text: steps[0]!.task, status: "open", order: 1, origin: { from: "library" }, ...after(0) }, { text: steps[1]!.task, status: "open", order: 2, origin: { from: "own" }, ...after(1), baseline: { met: 6, of: 10 }, goal: { met: 8, of: 10 }, measure: { id: "sent", text: "Sent within 48 hours" } }] }, owner);
    await site.ok("plan.bring", { ...at, add: [{ text: steps[2]!.task, status: "open", order: 3, origin: { from: "import" }, ...after(2) }], change: [] }, owner);
    const read = async () => (await site.ok("plan.read", at, owner)).tasks as { id: string; text: string; due: object; origin: { from: string }; status: string }[], [queue, cases, again] = await read();
    assert.deepEqual([queue!.due, cases!.due, again!.due], [{ day: "2026-03-02", time: "11:00" }, { day: "2026-03-09", time: "09:00" }, { day: "2026-06-02", time: "09:00" }]); assert.deepEqual([queue, cases, again].map(t => t!.origin.from), ["library", "own", "import"]);
    await site.ok("plan.draft", { ...p, task: cases!.id, text: "Something else", decision: "reject" }, owner); assert.equal((await read())[1]!.text, steps[1]!.task, "a rejected draft leaves the person's own words");
    // Done is not the same as better. The first check couldn't count, the second one could.
    const t = { ...p, task: cases!.id }, answers = async () => (await site.ok("followup.read", t, owner)).answers; await site.ok("plan.status", { ...t, status: "completed" }, owner); assert.deepEqual([(await answers()).done, (await answers()).goal], [true, "not-checked"]);
    const one = await site.ok("followup.check", { ...t, same: true }, owner); assert.equal((await answers()).goal, "not-enough"); await site.ok("followup.decide", { ...t, check: one.check, decision: "continue", reason: "Nobody counted that week" }, owner);
    const two = await site.ok("followup.check", { ...t, met: 8, of: 10, same: true }, owner), a = await answers(); assert.deepEqual([a.done, a.goal, a.change, a.cause, a.numbers.small], [true, "met", "better", "not-known", true]); assert.deepEqual([a.numbers.from, a.numbers.to, a.numbers.points], [60, 80, 20]);
    await site.ok("followup.decide", { ...t, check: two.check, decision: "close", reason: "It holds" }, owner); const end = await site.ok("followup.read", t, owner); assert.deepEqual([end.waits, end.decided.map((d: { reason: string }) => d.reason).sort()], [null, ["It holds", "Nobody counted that week"]]);
  } finally { db.close(); }
  }
});

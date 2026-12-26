import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { checkRecord } from "../../../engine/src/index.ts";
import { asReview, decide, followUp, sameMeasure, waiting } from "../followup.ts";
import type { Check, Followed } from "../followup.ts";

// The examples are found by what they hold, never by their name.
const kits = new URL("../../../kits/", import.meta.url), demos = readdirSync(kits).map(d => new URL(`${d}/demo-data.json`, kits)).filter(existsSync).map(f => JSON.parse(readFileSync(f, "utf8")));
const task = (more: Partial<Followed> = {}): Followed => ({ id: "t", status: "completed", ...more }), check = (met: number | null, of: number | null, more: Partial<Check> = {}): Check => ({ id: `c${met}`, at: "2026-06-01T10:00:00Z", met, of, ...more });

test("the example with later visits: 4 of 4 is met, 3 of 4 is missed, and no count is not enough evidence", () => {
  const demo = demos.find(d => d.followUps)!, action = demo.collections.find((c: { action?: unknown }) => c.action).action, visits = demo.followUps as { met: number | null; of: number | null }[];
  assert.deepEqual(visits.map(v => { const a = followUp(task({ status: action.status }), [check(v.met, v.of)]); return [`${v.met} of ${v.of}`, a.done, a.goal, a.change, a.next.join()]; }), [
    ["4 of 4", true, "met", "no-start", "close,adjust,continue"], ["3 of 4", true, "missed", "no-start", "close,adjust,continue"], ["null of null", true, "not-enough", "not-enough", "adjust,continue"]]);
  // The step is finished and nobody looked again. That is never "it helped".
  const before = followUp(task({ status: action.status }), []);
  assert.deepEqual([before.done, before.goal, before.change, before.next], [true, "not-checked", "not-checked", []]);
});
test("the example with a sample: 6 of 10, then 8 of 10, is 20 points up in two small samples, with no known cause", () => {
  const f = demos.find(d => d.figures?.followUp)!.figures.followUp, read = (s: string) => { const [met, of] = s.split(" of ").map(Number); return { met: met!, of: of! }; }, measure = { id: "sample", text: f.measure }, before = read(f.baseline), after = read(f.afterThreeMonths);
  const a = followUp(task({ baseline: before, measure }), [check(after.met, after.of, { measure })]);
  assert.deepEqual([a.change, a.numbers!.from, a.numbers!.to, a.numbers!.points, a.numbers!.small, a.cause], ["better", 60, 80, 20, true, "not-known"]);
  // The survey score is another measure. The two are never put together.
  const other = followUp(task({ baseline: { met: 43, of: 100 }, measure: { id: "survey", text: "A score" } }), [check(after.met, after.of, { measure })]);
  assert.deepEqual([other.change, other.numbers], ["other-measure", null]);
});
test("a change needs the same measure, asked in the same way", () => {
  assert.equal(sameMeasure({ id: "a", text: "x", version: "1" }, { id: "a", text: "y", version: "1" }), true);
  assert.equal(sameMeasure({ id: "a", text: "x", version: "1" }, { id: "a", text: "x", version: "2" }), false);
  assert.equal(followUp(task({ baseline: { met: 1, of: 4 } }), [check(4, 4)]).change, "other-measure", "nobody said what was measured");
});
test("done, goal and change never answer for each other", () => {
  const measure = { id: "m", text: "m" }, a = followUp(task({ status: "in progress", baseline: { met: 9, of: 10 }, goal: { met: 7, of: 10 }, measure }), [check(8, 10, { measure })]);
  assert.deepEqual([a.done, a.goal, a.change, a.numbers!.points], [false, "met", "worse", -10]);
  const less = followUp(task({ baseline: { met: 6, of: 10 }, goal: { met: 2, of: 10, better: "lower" }, measure }), [check(3, 10, { measure })]);
  assert.deepEqual([less.goal, less.change], ["missed", "better"]);
});
test("when fewer were looked at than the goal names, only a sure answer is given", () => {
  const goal = (met: number, of: number, seen: [number, number], better?: "lower") => followUp(task({ goal: { met, of, ...(better ? { better } : {}) } }), [check(...seen)]).goal;
  assert.deepEqual([goal(4, 4, [2, 2]), goal(4, 4, [1, 2]), goal(2, 4, [2, 2]), goal(1, 4, [2, 3], "lower"), goal(8, 10, [16, 20])], ["not-enough", "missed", "met", "missed", "met"]);
});
test("the newest check counts, and a reason is always kept", () => {
  const a = followUp(task(), [check(4, 4, { at: "2026-06-02T00:00:00Z" }), check(3, 4)]);
  assert.equal(a.goal, "met");
  assert.equal(decide(a, "close", " ")!.includes("why"), true);
  assert.equal(decide(a, "close", "It works now"), null);
  assert(decide(followUp(task(), [check(null, null)]), "close", "Enough"));
  assert(decide(followUp(task(), []), "continue", "Go on"));
  assert.deepEqual(checkRecord("review", asReview("t", a, { decision: "close", reason: " It works now " })), []);
});
test("a finished task nobody looked at again stays on the list", () => {
  const t = task({ lookOn: "2026-06-10" }), c = check(3, 4);
  assert.deepEqual([waiting(t, [], [], "2026-06-01"), waiting(t, [], [], "2026-06-10"), waiting(task(), [], [], "2026-06-10"), waiting(t, [c], [], "2026-06-10")], ["check-planned", "check-due", "check-undated", "decide"]);
  assert.equal(waiting(t, [c], [{ check: c.id, decision: "close", reason: "x", at: "2026-06-11", by: "a" }], "2026-06-12"), null);
  assert.equal(waiting(t, [c], [{ check: c.id, decision: "adjust", reason: "x", at: "2026-06-11", by: "a" }], "2026-06-12"), null, "somebody looked and decided, so nothing waits");
  const again = [{ check: c.id, decision: "continue" as const, reason: "x", at: "2026-06-11T10:00:00.000Z", by: "a", lookOn: "2026-06-20" }]; assert.deepEqual(["2026-06-12", "2026-06-20"].map(day => waiting(t, [c], again, day)), ["check-planned", "check-due"], "the day they chose");
  // Finished once more after that: it has to be looked at again.
  assert.deepEqual([waiting(task({ lookOn: "2026-07-01", lastDoneAt: "2026-06-15T10:00:00.000Z" }), [c], again, "2026-06-25"), waiting(task({ lastDoneAt: "2026-06-15T10:00:00.000Z" }), [c], again, "2026-06-25"), waiting(task({ lastDoneAt: "2026-06-05T10:00:00.000Z" }), [c], again, "2026-06-15")], ["check-planned", "check-undated", "check-planned"]);
  assert.equal(waiting(task({ status: "open" }), [], [], "2026-06-12"), null);
});

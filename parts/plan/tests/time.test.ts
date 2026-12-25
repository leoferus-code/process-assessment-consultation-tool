import assert from "node:assert/strict";
import { test } from "node:test";
import { dueState, instantOf, momentFor, schedule } from "../time.ts";
import type { PlanEvent, Unit } from "../time.ts";

const NY = "America/New_York", start = (day: string, time?: string): PlanEvent[] => [{ id: "s", label: "The start", day, ...(time ? { time } : {}) }], after = (amount: number, unit: Unit, events: PlanEvent[], zone = NY) => { const m = momentFor({ after: { event: "s", amount, unit } }, events, zone); return "problem" in m ? m.problem : `${m.day}${m.time ? ` ${m.time}` : ""}`; };

test("months and years end on a day that exists", () => {
  assert.deepEqual([1, 2, 3, 13, 25].map(n => after(n, "months", start("2026-01-31"))), ["2026-02-28", "2026-03-31", "2026-04-30", "2027-02-28", "2028-02-29"]);
  assert.deepEqual([1, 4].map(n => after(n, "years", start("2024-02-29"))), ["2025-02-28", "2028-02-29"]);
  assert.equal(after(1, "days", start("2028-02-28")), "2028-02-29");
  assert.equal(after(1, "days", start("2026-12-31")), "2027-01-01");
});
test("days keep the time on the wall when the clock changes. Hours are real hours", () => {
  // In New York the clock moves on by an hour on March 8, 2026, and back on November 1.
  assert.equal(after(1, "days", start("2026-03-07", "09:00")), "2026-03-08 09:00");
  assert.equal(after(24, "hours", start("2026-03-07", "09:00")), "2026-03-08 10:00");
  assert.equal(after(24, "hours", start("2026-10-31", "09:00")), "2026-11-01 08:00");
  assert.equal(after(2, "hours", start("2026-12-31", "23:15")), "2027-01-01 01:15");
  assert.equal(after(1, "weeks", start("2026-03-04", "09:00")), "2026-03-11 09:00");
});
test("hours over the end of summer time are real hours, also in the hour that comes twice", () => {
  const events = start("2026-11-01", "00:30"), from = instantOf(events[0]!, NY).getTime();
  for (const h of [1, 2, 3, 24, 25]) { const m = momentFor({ after: { event: "s", amount: h, unit: "hours" } }, events, NY); assert(!("problem" in m)); assert.equal((instantOf(m, NY).getTime() - from) / 36e5, h); }
});
test("what can't be worked out is said in plain words", () => {
  assert.match(after(2, "hours", start("2026-01-01")), /needs a time/);
  assert.match(after(1.5, "days", start("2026-01-01")), /whole number/);
  assert.match(after(-1, "days", start("2026-01-01")), /whole number/);
  assert.match(after(101, "years", start("2026-01-01")), /too far/);
  assert.match(after(100, "years", start("2150-01-01")), /too far/);
  assert.match(after(1, "days", []), /isn't in the plan/);
  assert("problem" in momentFor({ day: "2026-02-30" }, [], NY)); assert("problem" in momentFor({ day: "2026-02-20", time: "25:00" }, [], NY));
});
test("due, late and today follow the plan's own clock", () => {
  const at = (iso: string) => new Date(iso);
  // Eleven in the evening in New York is already the next day in UTC. The task isn't late yet.
  assert.equal(dueState({ day: "2026-06-01" }, at("2026-06-02T03:00:00Z"), NY), "today");
  assert.equal(dueState({ day: "2026-06-01" }, at("2026-06-02T04:00:00Z"), NY), "late");
  assert.equal(dueState({ day: "2026-06-01", time: "14:00" }, at("2026-06-01T17:59:00Z"), NY), "today");
  assert.equal(dueState({ day: "2026-06-01", time: "14:00" }, at("2026-06-01T18:01:00Z"), NY), "late");
  assert.deepEqual(["2026-06-08", "2026-06-09"].map(day => dueState({ day }, at("2026-06-01T12:00:00Z"), NY)), ["soon", "later"]);
  assert.equal(dueState(null, at("2026-06-01T12:00:00Z"), NY), "none");
});
test("a ready-made schedule shows every date before it is used, and leaves finished and later tasks alone", () => {
  const tasks = [{ id: "a", text: "A", status: "completed" }, { id: "b", text: "B", when: { day: "2026-01-05" } }, { id: "c", text: "C" }, { id: "d", text: "D" }, { id: "e", text: "E" }], list = schedule(tasks, { steps: [30, 60, 90], unit: "days" }, "s", start("2026-01-01"), NY);
  assert.deepEqual(list.map(x => [x.id, x.was, x.becomes]), [["b", { day: "2026-01-05" }, { day: "2026-01-31" }], ["c", null, { day: "2026-03-02" }], ["d", null, { day: "2026-04-01" }]]);
  assert("problem" in schedule(tasks, { steps: [2, 12, 24], unit: "hours" }, "s", start("2026-01-01"), NY)[0]!.becomes);
});

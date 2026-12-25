import assert from "node:assert/strict";
import { test } from "node:test";
import { dice } from "../../../engine/tests/dice.ts";
import { addMonths, dueState, instantOf, isZone, momentFor, momentOf, schedule } from "../time.ts";
import type { PlanEvent, Unit } from "../time.ts";

const NY = "America/New_York", start = (day: string, time?: string): PlanEvent[] => [{ id: "s", label: "The start", day, ...(time ? { time } : {}) }], after = (amount: number, unit: Unit, events: PlanEvent[], zone = NY) => { const m = momentFor({ after: { event: "s", amount, unit } }, events, zone); return "problem" in m ? m.problem : `${m.day}${m.time ? ` ${m.time}` : ""}`; };

test("months and years end on a day that exists", () => {
  assert.deepEqual([1, 2, 3, 13, 25].map(n => after(n, "months", start("2026-01-31"))), ["2026-02-28", "2026-03-31", "2026-04-30", "2027-02-28", "2028-02-29"]);
  assert.deepEqual([1, 4].map(n => after(n, "years", start("2024-02-29"))), ["2025-02-28", "2028-02-29"]);
  assert.equal(addMonths("2026-03-31", -1), "2026-02-28");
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
test("an hour that doesn't exist moves on, and of an hour that comes twice the first one counts", () => {
  assert.equal(instantOf({ day: "2026-03-08", time: "02:30" }, NY).toISOString(), "2026-03-08T07:30:00.000Z"); // 03:30 on the wall
  assert.equal(instantOf({ day: "2026-11-01", time: "01:30" }, NY).toISOString(), "2026-11-01T05:30:00.000Z");
  assert.equal(instantOf({ day: "2026-10-04", time: "02:15" }, "Australia/Lord_Howe").toISOString(), "2026-10-03T15:45:00.000Z"); // a change of half an hour
  assert.equal(instantOf({ day: "2026-06-01", time: "00:00" }, "Asia/Kathmandu").toISOString(), "2026-05-31T18:15:00.000Z");
});
test("what can't be worked out is said in plain words", () => {
  assert.match(after(2, "hours", start("2026-01-01")), /needs a time/);
  assert.match(after(1.5, "days", start("2026-01-01")), /whole number/);
  assert.match(after(-1, "days", start("2026-01-01")), /whole number/);
  assert.match(after(101, "years", start("2026-01-01")), /too far/);
  assert.match(after(100, "years", start("2150-01-01")), /too far/);
  assert.match(after(1, "days", []), /isn't in the plan/);
  assert("problem" in momentFor({ day: "2026-02-30" }, [], NY)); assert("problem" in momentFor({ day: "2026-02-20", time: "25:00" }, [], NY));
  assert.deepEqual([isZone(NY), isZone("Nowhere/Land"), isZone("")], [true, false, false]);
});
test("in every zone, a time on the wall and back is the same time", () => {
  const roll = dice(905), zones = [NY, "Europe/Brussels", "Asia/Kolkata", "Pacific/Auckland", "Pacific/Chatham", "America/St_Johns", "UTC", "Africa/Casablanca", "Pacific/Kiritimati"]; let naive = 0;
  for (let n = 0; n < 3000; n++) {
    const zone = zones[Math.floor(roll() * zones.length)]!, at = new Date(Math.floor(Date.parse("2000-01-01") / 6e4 + roll() * 28e6) * 6e4), m = momentOf(at, zone), back = instantOf(m, zone);
    assert.deepEqual(momentOf(back, zone), m); assert(back <= at, `${zone} ${at.toISOString()}`);
    if (new Date(`${m.day}T${m.time}:00Z`).getTime() !== back.getTime()) naive++;
  }
  assert(naive > 2000, "reading the wall as UTC must be found wrong");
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

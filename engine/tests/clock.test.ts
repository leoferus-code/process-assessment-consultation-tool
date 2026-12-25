import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, addMonths, instantOf, isTime, isZone, momentOf } from "../src/index.ts";
import { dice } from "./dice.ts";

const NY = "America/New_York";
test("an hour that doesn't exist moves on, and of an hour that comes twice the first one counts", () => {
  assert.equal(instantOf({ day: "2026-03-08", time: "02:30" }, NY).toISOString(), "2026-03-08T07:30:00.000Z"); // 03:30 on the wall
  assert.equal(instantOf({ day: "2026-11-01", time: "01:30" }, NY).toISOString(), "2026-11-01T05:30:00.000Z");
  assert.equal(instantOf({ day: "2026-10-04", time: "02:15" }, "Australia/Lord_Howe").toISOString(), "2026-10-03T15:45:00.000Z"); // a change of half an hour
  assert.equal(instantOf({ day: "2026-06-01" }, "Asia/Kathmandu").toISOString(), "2026-05-31T18:15:00.000Z");
});
test("in every zone, a time on the wall and back is the same time", () => {
  const roll = dice(905), zones = [NY, "Europe/Brussels", "Asia/Kolkata", "Pacific/Auckland", "Pacific/Chatham", "America/St_Johns", "UTC", "Africa/Casablanca", "Pacific/Kiritimati"]; let naive = 0;
  for (let n = 0; n < 3000; n++) {
    const zone = zones[Math.floor(roll() * zones.length)]!, at = new Date(Math.floor(Date.parse("2000-01-01") / 6e4 + roll() * 28e6) * 6e4), m = momentOf(at, zone), back = instantOf(m, zone);
    assert.equal(back.getTime(), at.getTime(), `${zone} ${at.toISOString()}`);
    if (new Date(`${m.day}T${m.time}:00Z`).getTime() !== back.getTime()) naive++;
  }
  assert(naive > 2000, "reading the wall as UTC must be found wrong");
});
test("the hour that comes twice keeps its place: every moment of a year comes back exactly", () => {
  assert.deepEqual([momentOf(new Date("2026-11-01T05:30:00Z"), NY), momentOf(new Date("2026-11-01T06:30:00Z"), NY)], [{ day: "2026-11-01", time: "01:30" }, { day: "2026-11-01", time: "01:30", second: true }]); let twice = 0;
  for (const zone of [NY, "Europe/Berlin", "Australia/Lord_Howe", "America/Santiago", "Asia/Tehran"]) for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 18e5) { const m = momentOf(new Date(t), zone); if (m.second) twice++; assert.equal(instantOf(m, zone).getTime(), t, zone); }
  assert(twice > 5);
});
test("days and months end on a day that exists", () => {
  assert.deepEqual([addMonths("2026-01-31", 1), addMonths("2028-01-31", 1), addMonths("2024-02-29", 12), addMonths("2026-03-31", -1), addMonths("2026-12-01", 1)], ["2026-02-28", "2028-02-29", "2025-02-28", "2026-02-28", "2027-01-01"]);
  assert.deepEqual([addDays("2028-02-28", 1), addDays("2026-12-31", 1), addDays("2026-03-08", 1)], ["2028-02-29", "2027-01-01", "2026-03-09"]);
  assert.deepEqual([isTime("23:59"), isTime("24:00"), isTime("9:00"), isZone(NY), isZone("Nowhere/Land"), isZone("")], [true, false, false, true, false, false]);
});

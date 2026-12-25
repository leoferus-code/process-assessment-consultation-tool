// Days, times and "so long after an event". A plan has one time zone, and every date in it is a date on the wall there.
import { addDays, addMonths, instantOf, isDay, isTime, isZone, momentOf } from "../../engine/src/index.ts";
import type { Moment } from "../../engine/src/index.ts";

export { addDays, addMonths, instantOf, isTime, isZone, momentOf };
export type { Moment };

export const UNITS = ["hours", "days", "weeks", "months", "years"] as const;
export type Unit = (typeof UNITS)[number];
export interface PlanEvent extends Moment { id: string; label: string }
export type When = Moment | { after: { event: string; amount: number; unit: Unit } };
export type Found = Moment | { problem: string };

const MOST: Record<Unit, number> = { hours: 24 * 366, days: 36600, weeks: 5200, months: 1200, years: 100 }, FIRST = "1970-01-01", LAST = "2199-12-31";

// Works out the date of one step. Always counted from the event itself, so 3 months is never "1 month, three times", which can lose days.
export function momentFor(when: When, events: PlanEvent[], zone: string): Found {
  const no = (problem: string): Found => ({ problem }), inside = (m: Moment): Found => (m.day >= FIRST && m.day <= LAST ? m : no("This date is too far away."));
  if (!("after" in when)) return !isDay(when.day) ? no("This isn't a real date. Use one such as 2026-12-31.") : when.time !== undefined && !isTime(when.time) ? no("This isn't a real time. Use one such as 14:30.") : inside(when);
  const { amount, unit, event } = when.after, start = events.find(e => e.id === event);
  if (!start) return no("This step counts from a start that isn't in the plan. Choose another start, or an exact date.");
  if (!UNITS.includes(unit)) return no("Choose hours, days, weeks, months or years.");
  if (!Number.isInteger(amount) || amount < 0) return no("Use a whole number, such as 7.");
  if (amount > MOST[unit]) return no("This date is too far away.");
  if (!isDay(start.day) || (start.time !== undefined && !isTime(start.time))) return no(`"${start.label}" has no real date yet.`);
  const at = (day: string): Found => inside({ day, ...(start.time !== undefined ? { time: start.time } : {}) });
  switch (unit) {
    // Hours are real hours, also in the night the clock changes. That needs a start with a time.
    case "hours": return start.time === undefined ? no(`This step counts in hours, so "${start.label}" needs a time, not only a day.`) : inside(momentOf(new Date(instantOf(start, zone).getTime() + amount * 36e5), zone));
    case "days": return at(addDays(start.day, amount));
    case "weeks": return at(addDays(start.day, amount * 7));
    case "months": return at(addMonths(start.day, amount));
    case "years": return at(addMonths(start.day, amount * 12));
  }
}

export type Due = "none" | "later" | "soon" | "today" | "late";
const SOON = 7;
// A task for a whole day is late once that day is over where the plan is. One with a time is late as soon as the time has passed.
export function dueState(due: Moment | null | undefined, now: Date, zone: string): Due {
  if (!due) return "none";
  const today = momentOf(now, zone).day;
  if (due.time !== undefined ? now.getTime() > instantOf(due, zone).getTime() : due.day < today) return "late";
  return due.day <= today ? "today" : due.day <= addDays(today, SOON) ? "soon" : "later";
}

// ---------- Ready-made schedules ----------
export interface Preset { id: string; steps: number[]; unit: Unit }
export const PRESETS: Preset[] = [{ id: "30-60-90-days", steps: [30, 60, 90], unit: "days" }, { id: "2-12-24-hours", steps: [2, 12, 24], unit: "hours" }, { id: "1-2-3-years", steps: [1, 2, 3], unit: "years" }];
export const isPreset = (p: unknown): p is Preset => { const x = p as Preset | null; return Boolean(x) && typeof x!.id === "string" && UNITS.includes(x!.unit) && Array.isArray(x!.steps) && x!.steps.length > 0 && x!.steps.every(n => Number.isInteger(n) && n >= 0 && n <= MOST[x!.unit]); };

export interface Shift { id: string; text: string; was: Moment | null; becomes: Found; when: When }
// What a ready-made schedule would do, before anything is saved. The first step goes to the first open task. Finished tasks and later ones keep their dates.
export function schedule(tasks: { id: string; text: string; status?: string; when?: When }[], preset: Pick<Preset, "steps" | "unit">, event: string, events: PlanEvent[], zone: string): Shift[] {
  const open = tasks.filter(t => t.status !== "completed" && t.status !== "stopped");
  return preset.steps.slice(0, open.length).map((amount, n) => {
    const t = open[n]!, when: When = { after: { event, amount, unit: preset.unit } }, was = t.when ? momentFor(t.when, events, zone) : null;
    return { id: t.id, text: t.text, was: was && "problem" in was ? null : was, becomes: momentFor(when, events, zone), when };
  });
}

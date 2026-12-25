// Days, times and "so long after an event". A plan has one time zone, and every date in it is a date on the wall there.
import { isDay } from "../../engine/src/index.ts";

export const UNITS = ["hours", "days", "weeks", "months", "years"] as const;
export type Unit = (typeof UNITS)[number];
export interface Moment { day: string; time?: string } // time is "14:30". Without one, it is the whole day.
export interface PlanEvent extends Moment { id: string; label: string }
export type When = Moment | { after: { event: string; amount: number; unit: Unit } };
export type Found = Moment | { problem: string };

const MOST: Record<Unit, number> = { hours: 24 * 366, days: 36600, weeks: 5200, months: 1200, years: 100 }, FIRST = "1970-01-01", LAST = "2199-12-31";
const two = (n: number) => String(n).padStart(2, "0"), DAY = 864e5;
export const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function isZone(zone: unknown): zone is string { if (typeof zone !== "string" || !zone) return false; try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); return true; } catch { return false; } }

const clocks = new Map<string, Intl.DateTimeFormat>();
function clock(zone: string): Intl.DateTimeFormat { let c = clocks.get(zone); if (!c) clocks.set(zone, (c = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }))); return c; }
// What the clock on the wall says at one moment, as if it were a time in UTC. Subtracting the two gives the distance to UTC.
function onWall(at: number, zone: string): number { const p = Object.fromEntries(clock(zone).formatToParts(at).map(x => [x.type, Number(x.value)])) as Record<string, number>; return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!); }
export function momentOf(at: Date, zone: string): Required<Moment> { const s = new Date(onWall(Math.floor(at.getTime() / 1000) * 1000, zone)).toISOString(); return { day: s.slice(0, 10), time: s.slice(11, 16) }; }

// When summer time begins, an hour doesn't exist: that time moves on by the hour that was skipped. When it ends, an hour comes twice: the first one counts.
export function instantOf({ day, time = "00:00" }: Moment, zone: string): Date {
  const wall = Date.parse(`${day}T${time}:00Z`), off = (at: number) => onWall(at, zone) - at, before = wall - off(wall - DAY), after = wall - off(wall + DAY);
  const fits = [before, after].filter(at => onWall(at, zone) === wall);
  return new Date(fits.length ? Math.min(...fits) : before);
}

export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
// The 31st plus one month is the last day of the next month. February 29 plus one year is February 28.
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number], months = y * 12 + (m - 1) + n, year = Math.floor(months / 12), month = months - year * 12 + 1;
  return `${String(year).padStart(4, "0")}-${two(month)}-${two(Math.min(d, new Date(Date.UTC(year, month, 0)).getUTCDate()))}`;
}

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

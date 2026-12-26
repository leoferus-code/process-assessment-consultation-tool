// The clock on the wall in one time zone, and the moment it stands for. Every date of a plan and every calendar event uses this one rule.

export interface Moment { day: string; time?: string; second?: true } // time is "14:30". Without one, it is the whole day. second: when the clock goes back, an hour comes twice, and this is the second time
const DAY = 864e5, two = (n: number) => String(n).padStart(2, "0");
export const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function isZone(zone: unknown): zone is string { if (typeof zone !== "string" || !zone) return false; try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); return true; } catch { return false; } }

const clocks = new Map<string, Intl.DateTimeFormat>();
function clock(zone: string): Intl.DateTimeFormat { let c = clocks.get(zone); if (!c) clocks.set(zone, (c = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }))); return c; }
// What the clock on the wall says at one moment, as if it were a time in UTC. Subtracting the two gives the distance to UTC.
function onWall(at: number, zone: string): number { const p = Object.fromEntries(clock(zone).formatToParts(at).map(x => [x.type, Number(x.value)])) as Record<string, number>; return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!); }
export function momentOf(at: Date, zone: string): Moment & { time: string } {
  const now = Math.floor(at.getTime() / 1000) * 1000, s = new Date(onWall(now, zone)).toISOString(), m = { day: s.slice(0, 10), time: s.slice(11, 16) };
  return now - instantOf(m, zone).getTime() >= 6e4 ? { ...m, second: true } : m;
}

// When summer time begins, an hour doesn't exist: that time moves on by the hour that was skipped. When it ends, an hour comes twice: the first one counts, unless it says "second".
export function instantOf({ day, time = "00:00", second }: Moment, zone: string): Date {
  const wall = Date.parse(`${day}T${time}:00Z`), off = (at: number) => onWall(at, zone) - at, before = wall - off(wall - DAY), after = wall - off(wall + DAY);
  const fits = [before, after].filter(at => onWall(at, zone) === wall);
  return new Date(fits.length ? (second ? Math.max(...fits) : Math.min(...fits)) : before);
}

export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
// The 31st plus one month is the last day of the next month. February 29 plus one year is February 28.
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number], months = y * 12 + (m - 1) + n, year = Math.floor(months / 12), month = months - year * 12 + 1;
  return `${String(year).padStart(4, "0")}-${two(month)}-${two(Math.min(d, new Date(Date.UTC(year, month, 0)).getUTCDate()))}`;
}

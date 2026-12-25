// One task as a calendar event: a standard file (RFC 5545), an address for a web calendar, or a line in a private calendar link.
// An event holds the task's words, its date and a link back. It has no place for anything else, so nothing else can slip in.
import type { Service } from "./services.ts";

export interface Dated { id: string; text: string; day: string; time?: string; zone: string; revision: number; changed: string; link: string; stopped?: boolean } // revision goes up whenever the words or the date change. changed: when that was, as an ISO time.

const MINUTES = 30, LONGEST = 200, DAY = 864e5;
const wall = (at: number, zone: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at).map(x => [x.type, Number(x.value)])) as Record<string, number>; return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!); };
// The same rule as the plan uses: a skipped hour moves on, and of an hour that comes twice the first one counts.
export function startOf(e: Pick<Dated, "day" | "time" | "zone">): Date {
  const want = Date.parse(`${e.day}T${e.time ?? "00:00"}:00Z`), off = (at: number) => wall(at, e.zone) - at, before = want - off(want - DAY), after = want - off(want + DAY), fits = [before, after].filter(at => wall(at, e.zone) === want);
  return new Date(fits.length ? Math.min(...fits) : before);
}
const basic = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, ""), nextDay = (day: string) => new Date(Date.parse(day) + DAY).toISOString().slice(0, 10), oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();
// Cut by whole letters, so half a letter or half an emoji never remains.
export function title(text: string): string { const s = [...oneLine(text)]; return s.length > LONGEST ? `${s.slice(0, LONGEST - 1).join("")}…` : s.join(""); }
const times = (e: Dated) => { const start = startOf(e); return { start, end: new Date(start.getTime() + MINUTES * 6e4) }; };

// ---------- The file ----------
export const escapeText = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
// No line is longer than 75 bytes. The next line starts with a space, and a letter is never cut in two.
export function fold(line: string): string {
  const size = (c: string) => { const n = c.codePointAt(0)!; return n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4; };
  let out = "", used = 0;
  for (const c of line) { const n = size(c); if (used + n > 75) { out += "\r\n "; used = 1; } out += c; used += n; }
  return out;
}
function eventLines(e: Dated): string[] {
  const { start, end } = times(e), changed = basic(new Date(e.changed));
  return [
    "BEGIN:VEVENT", `UID:${escapeText(e.id)}@pact`, `DTSTAMP:${changed}`, `LAST-MODIFIED:${changed}`, `SEQUENCE:${Math.max(0, e.revision)}`,
    ...(e.time === undefined ? [`DTSTART;VALUE=DATE:${e.day.replaceAll("-", "")}`, `DTEND;VALUE=DATE:${nextDay(e.day).replaceAll("-", "")}`] : [`DTSTART:${basic(start)}`, `DTEND:${basic(end)}`]),
    `SUMMARY:${escapeText(title(e.text))}`, `DESCRIPTION:${escapeText(e.link)}`, `URL:${new URL(e.link).href}`, "TRANSP:TRANSPARENT", "CLASS:PRIVATE", ...(e.stopped ? ["STATUS:CANCELLED"] : []),
    // A whole day begins at midnight, so its reminder comes nine hours later: at nine in the morning. One with a time reminds half an hour before.
    ...(e.stopped ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(title(e.text))}`, `TRIGGER:${e.time === undefined ? "PT9H" : "-PT30M"}`, "END:VALARM"]), "END:VEVENT",
  ];
}
// A calendar must hold at least one thing. An empty one gets a time zone, which nobody sees.
const NOTHING = ["BEGIN:VTIMEZONE", "TZID:Etc/UTC", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0000", "TZOFFSETTO:+0000", "END:STANDARD", "END:VTIMEZONE"];
const wrap = (about: string[], inside: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PACT//Tasks//EN", "CALSCALE:GREGORIAN", ...about, ...inside, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
export const asFile = (e: Dated): string => wrap([], eventLines(e));
export const asFeed = (list: Dated[], name: string): string => wrap([`NAME:${escapeText(oneLine(name))}`, `X-WR-CALNAME:${escapeText(oneLine(name))}`, "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"], list.length ? list.flatMap(eventLines) : NOTHING);
export const fileName = "task.ics", FILE_TYPE = "text/calendar; charset=utf-8";

// ---------- The address ----------
// Spaces become %20, never "+", because Outlook shows a "+" as it is.
export function asAddress(e: Dated, s: Service): string {
  if (s.way !== "address" || !s.address || !s.fields) throw new Error(`"${s.id}" has no address`);
  const f = s.fields, { start, end } = times(e), all = e.time === undefined, out: [string, string][] = Object.entries(s.fixed ?? {});
  const when = (d: Date) => (s.form === "basic" ? basic(d) : `${d.toISOString().slice(0, 19)}Z`), day = (d: string) => (s.form === "basic" ? d.replaceAll("-", "") : d), [from, to] = all ? [day(e.day), day(nextDay(e.day))] : [when(start), when(end)];
  out.push([f.title, title(e.text)]);
  if (f.dates) out.push([f.dates, `${from}/${to}`]); else out.push([f.start!, from], [f.end!, to]);
  if (all && f.allDay) out.push([f.allDay, "true"]);
  if (!all) for (const z of f.zones ?? []) out.push([z, e.zone]);
  out.push([f.details, new URL(e.link).href]);
  return `${s.address}?${out.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}
// The private link, for a calendar that keeps looking. Apple opens "webcal", the others want the address itself.
export const asWebcal = (address: string) => address.replace(/^https:/, "webcal:");

// ---------- What the words may give away ----------
// People write tasks. A calendar is often shared, so a name or a result in the words must not go along unseen.
export type Tells = "name" | "result";
const letters = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// "names" is everyone in the project, not only those who were rated. Otherwise the warning itself would say who was.
export function tells(text: string, names: string[]): Tells[] {
  const said = ` ${letters(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `, out: Tells[] = [];
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text) || names.some(n => { const parts = letters(n).split(/[^\p{L}\p{N}]+/u).filter(Boolean); return (parts.length > 0 && said.includes(` ${parts.join(" ")} `)) || (NO_SPACES.test(n) && letters(text).includes(letters(n).replace(/\s+/g, ""))) || parts.some(p => [...p].length >= 2 && !SMALL.has(p) && said.includes(` ${p} `)); })) out.push("name");
  if (/\d\s*%|\b\d+\s+(?:of|out of)\s+\d+\b/i.test(text)) out.push("result");
  return out;
}
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u; // written without spaces between the words
const SMALL = new Set(["de", "la", "le", "da", "di", "do", "du", "el", "al", "van", "von", "der", "den", "the", "and", "mr", "ms", "mrs", "dr", "jr", "sr", "made", "up"]);
export const NEUTRAL = "A task in PACT";
// Nobody is there to ask when a calendar looks by itself, so a private link always takes the neutral title when the words tell too much.
export const quiet = (e: Dated, names: string[]): Dated => (tells(e.text, names).length ? { ...e, text: NEUTRAL } : e);

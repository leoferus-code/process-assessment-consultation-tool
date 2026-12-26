// Brings tasks in from a table, such as a CSV or an Excel sheet. It adds nothing by itself: a person sees what is new, what changes and what repeats, and picks the rows.
// It works on rows of words. Opening the file safely is done before this.
import { addDays, isDay } from "../../engine/src/index.ts";
import { inPlan, MOST_TASKS, PRIORITIES, STATUSES } from "./plan.ts";
import type { OwnField, Owner, Task, TaskFields } from "./plan.ts";
import { isTime, momentFor, UNITS } from "./time.ts";
import type { PlanEvent, Unit, When } from "./time.ts";

export const TARGETS = ["text", "owner", "due", "goal", "status", "priority", "note", "id"] as const;
export type Target = (typeof TARGETS)[number];
export type Columns = Partial<Record<Target, number>> & { fields?: Record<string, number> };
// Words people use at the top of a column. The first one that fits wins.
const KNOWN: Record<Target, RegExp> = {
  id: /^(id|key|number|no\.?|#|pact id)$/, text: /^(tasks?|actions?|to.?dos?|what|items?|steps?|activity|description|title|what needs to happen)$/, owner: /^(owners?|who|responsible|assigned( to)?|assignee|person|name)$/,
  due: /^(due|due date|date|when|deadline|by|finish( date)?|target date|end( date)?)$/, goal: /^(goals?|targets?|expected( outcome| result)?|outcome|success( measure)?|how will we know)$/, status: /^(status|state|progress)$/, priority: /^(priority|importance|urgency)$/, note: /^(notes?|comments?|remarks?|details?)$/,
};
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim(), bare = (s: string) => plain(s).replace(/[.!…]+$/, "");
export interface Guess { columns: Columns; header: boolean }
// A first guess at which column is which. The person can change every one of them.
export function guessColumns(rows: string[][], own: OwnField[] = []): Guess {
  const head = (rows[0] ?? []).map(plain), columns: Columns = {}, taken = new Set<number>();
  for (const t of TARGETS) { const at = head.findIndex((c, n) => !taken.has(n) && KNOWN[t].test(c)); if (at >= 0) { columns[t] = at; taken.add(at); } }
  for (const f of own) { const at = head.findIndex((c, n) => !taken.has(n) && (c === plain(f.label) || c === plain(f.id))); if (at >= 0) { (columns.fields ??= {})[f.id] = at; taken.add(at); } }
  const header = taken.size > 0;
  if (columns.text === undefined) { const width = Math.max(0, ...rows.map(r => r.length)), body = header ? rows.slice(1) : rows, long = (n: number) => body.reduce((s, r) => s + (r[n] ?? "").length, 0), free = [...Array(width).keys()].filter(n => !taken.has(n)).sort((a, b) => long(b) - long(a))[0]; if (free !== undefined) columns.text = free; }
  return { columns, header };
}

const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], DAYNAME = "(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?", MONTHNAME = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
export const NO_DATE = /^(no date( yet)?|none|n\/?a|not yet|later|some ?day|tbd|\?+|[-–—]+)$/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export type DateOrder = "day" | "month";
// 3/4/2026 can be two dates. The whole column together often tells. If it doesn't, nobody guesses: the person is asked.
export function orderIn(cells: string[]): DateOrder | "either" | "both" {
  let day = false, month = false;
  for (const c of cells) { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}\b/.exec(c.trim()) ?? /^(\d{1,2})\/(\d{1,2})$/.exec(c.trim()); if (!m) continue; if (Number(m[1]) > 12) day = true; if (Number(m[2]) > 12) month = true; }
  return day && month ? "both" : day ? "day" : month ? "month" : "either";
}
const pad = (n: number | string) => String(n).padStart(2, "0"), full = (y: string) => (y.length === 2 ? `20${y}` : y);
const clockIn = (s: string): string | null | undefined => { const t = s.trim(); if (!t) return undefined; const m = /^(?:at\s+|T)?(\d{1,2})(?::(\d{2}))?(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?$/i.exec(t); if (!m || (!m[2] && !m[3])) return null; let h = Number(m[1]); if (m[3]) { if (h < 1 || h > 12) return null; h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0); } const time = `${pad(h)}:${m[2] ?? "00"}`; return isTime(time) ? time : null; };
export type ReadDate = { when: When; odd?: string } | { problem: string } | null; // odd: the day of the week that was written doesn't fit the date
// "today" is needed for what people write without a year, and for words such as "tomorrow". Without a year, it is the next such day.
export function readDate(cell: string, how: { order?: DateOrder; event?: string; excel?: boolean; today?: string } = {}): ReadDate {
  const r = dateIn(cell, how), said = new RegExp(`^${DAYNAME},?\\s+\\S`, "i").exec(cell.trim())?.[1]; if (!said || !r || !("when" in r) || !("day" in r.when)) return r;
  const at = new Date(`${r.when.day}T00:00:00Z`); return WEEK[at.getUTCDay()] === said.slice(0, 3).toLowerCase() ? r : { ...r, odd: `"${cell.trim().slice(0, 40)}" doesn't fit: ${at.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" })} is a ${at.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" })}. Check the date.` };
}
function dateIn(cell: string, { order, event, excel, today }: { order?: DateOrder; event?: string; excel?: boolean; today?: string } = {}): ReadDate {
  if (NO_DATE.test(cell.trim())) return null;
  const c = cell.trim().replace(new RegExp(`^${DAYNAME},?\\s+(?=\\S)`, "i"), m => (today && new RegExp(`^${DAYNAME}\\s+(at\\s+)?\\d{1,2}(:|\\s*[ap]m)`, "i").test(cell.trim()) ? m : "")).replace(/^the\s+(?=\d)/i, ""), wrong = { problem: `PACT can't read the date "${c.slice(0, 40)}".` };
  if (!c) return null;
  const done = (y: string, m: string | number, d: string | number, rest: string): ReadDate => { const day = `${full(y)}-${pad(m)}-${pad(d)}`, time = clockIn(rest.replace(/^,/, "")); return !isDay(day) || time === null ? wrong : { when: { day, ...(time && !(excel && time === "00:00") ? { time } : {}) } }; };
  if (today) {
    const spoken = /^(.+?),?\s+(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2})$/i.exec(c), words = (spoken?.[1] ?? c).toLowerCase(), at = spoken ? clockIn(spoken[2]!) : undefined, on = (day: string): ReadDate => (at === null ? wrong : { when: { day, ...(at ? { time: at } : {}) } });
    const near = ({ today: 0, tomorrow: 1, "the day after tomorrow": 2, "day after tomorrow": 2 } as Record<string, number>)[words]; if (near !== undefined) return on(addDays(today, near));
    const w = new RegExp(`^(?:next |this |coming )?${DAYNAME}$`, "i").exec(words); if (w) { const to = WEEK.indexOf(w[1]!.slice(0, 3)), from = new Date(`${today}T00:00:00Z`).getUTCDay(); return on(addDays(today, ((to - from + 6) % 7) + 1)); }
    const next = (month: number, day: number): ReadDate => { for (let y = Number(today.slice(0, 4)), n = 0; n < 9; n++) { const x = `${y + n}-${pad(month)}-${pad(day)}`; if (isDay(x) && x >= today) return on(x); } return wrong; };
    const a = new RegExp(`^${MONTHNAME} (\\d{1,2})(?:st|nd|rd|th)?$`, "i").exec(words), b = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?(?: of)?[ -]${MONTHNAME}$`, "i").exec(words); if (a) return next(MONTHS.indexOf(a[1]!.slice(0, 3)) + 1, Number(a[2])); if (b) return next(MONTHS.indexOf(b[2]!.slice(0, 3)) + 1, Number(b[1]));
    const s = /^(\d{1,2})\/(\d{1,2})$/.exec(words); if (s) { const [x, y] = [Number(s[1]), Number(s[2])], way = x > 12 ? "day" : y > 12 || x === y ? "month" : order; return !way ? { problem: `"${c.slice(0, 40)}" can be two dates. Say if the day or the month comes first.` } : way === "day" ? next(y, x) : next(x, y); }
  }
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/.exec(c) ?? /^(\d{4})\/(\d{1,2})\/(\d{1,2})(.*)$/.exec(c);
  if (m) return done(m[1]!, m[2]!, m[3]!, m[4]!);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)(.*)$/.exec(c);
  if (m) { const [a, b] = [Number(m[1]), Number(m[2])], way = a > 12 ? "day" : b > 12 ? "month" : a === b ? "day" : order; return !way ? { problem: `"${c.slice(0, 40)}" can be two dates. Say if the day or the month comes first.` } : way === "day" ? done(m[3]!, b, a, m[4]!) : done(m[3]!, a, b, m[4]!); }
  const named = (name: string) => (new RegExp(`^${MONTHNAME}$`, "i").test(name) ? MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1 : 0);
  m = /^(\d{1,2})(?:st|nd|rd|th)?(?: of)?[ -]([a-z]{3,9})\.?,?[ -](\d{4})(.*)$/i.exec(c); if (m) return named(m[2]!) ? done(m[3]!, named(m[2]!), m[1]!, m[4]!) : wrong;
  m = /^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})(.*)$/i.exec(c); if (m) return named(m[1]!) ? done(m[3]!, named(m[1]!), m[2]!, m[4]!) : wrong;
  // "30 days", "after 2 hours", "in 3 months"
  m = /^(?:in |after |\+)?\s*(\d{1,4})\s*(hours?|days?|weeks?|months?|years?)(?: after| later)?$/i.exec(c);
  if (m) { const unit = `${m[2]!.toLowerCase().replace(/s$/, "")}s` as Unit; return !event ? { problem: `"${c}" counts from a start. Choose the start first.` } : UNITS.includes(unit) ? { when: { after: { event, amount: Number(m[1]), unit } } } : wrong; }
  // Excel keeps a date as the number of days since the end of 1899.
  if (excel && /^\d{5}(\.\d+)?$/.test(c)) { const n = Number(c), minutes = Math.round((n % 1) * 1440), at = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 864e5 + minutes * 6e4).toISOString(); return { when: { day: at.slice(0, 10), ...(minutes ? { time: at.slice(11, 16) } : {}) } }; }
  return wrong;
}

// A date at the end of a line, such as "Order gloves, January 12" or "Call Ana by next Friday". Only what clearly is one: a bare number, or a weekday in the middle of a sentence, stays in the words.
export function dateAtEnd(line: string, o: { order?: DateOrder; today: string }): { text: string; date: string } | null {
  const words = line.trim().split(/\s+/);
  for (let n = Math.max(1, words.length - 7); n < words.length; n++) {
    const before = words.slice(0, n).join(" "), text = before.replace(/\s*[,;:(–—-]+$/, "").trim(), whole = words.slice(n).join(" "), rest = whole.replace(/^\(/, "").replace(/[).]+$/, ""), date = rest.replace(/^(by|on|due|before|until|for)\s+/i, ""), apart = text !== before || date !== rest || whole.startsWith("("); if (!text) continue;
    if (NO_DATE.test(date) ? text !== before && /^no date|^tbd|^later/i.test(date) : (() => { const r = readDate(date, { today: o.today, ...(o.order ? { order: o.order } : {}) }); return r !== null && ("when" in r ? !("after" in r.when) : /two dates/.test(r.problem)) && (apart || !/^(\d{1,2}\/|(sun|mon|tue|wed|thu|fri|sat)[a-z]*$)/i.test(date)); })()) return { text, date };
  }
  return null;
}

const STATUS_WORDS: [RegExp, string][] = [[/^(done|completed?|finished|closed|100 ?%)$/, "completed"], [/^(in progress|started|doing|ongoing|under way|underway|active)$/, "in progress"], [/^(stopped|canceled|cancelled|dropped|on hold)$/, "stopped"], [/^(open|new|to do|todo|not started|planned|waiting)$/, "open"]];
const PRIORITY_WORDS: [RegExp, string][] = [[/^(high|urgent|critical|1|a|must)$/, "high"], [/^(normal|medium|med|2|b)$/, "normal"], [/^(low|3|c)$/, "low"]];
const said = (list: [RegExp, string][], cell: string) => list.find(([re]) => re.test(plain(cell)))?.[1];

export interface Row {
  row: number; kind: "new" | "changed" | "repeated" | "empty"; on: boolean; fields: Partial<TaskFields>; task?: string; // task: the one in the plan it is about
  changes: { field: string; was: unknown; now: unknown }[]; notes: string[]; dateFrom?: string; // dateFrom: the words a date was read from, so a person can check it. notes: what couldn't be read. The row can still come in without it.
}
export interface Options { columns: Columns; header: boolean; order?: DateOrder; event?: string; excel?: boolean; today?: string; people?: { id: string; name: string }[] }
export interface Preview { rows: Row[]; more: number; askOrder: boolean }
const CELL = 2000, clean = (s: string | undefined) => (s ?? "").replace(/^'(?=[=+\-@])/, "").trim().slice(0, CELL);

export function preview(rows: string[][], tasks: Task[], o: Options, plan: { events: PlanEvent[]; zone: string }): Preview {
  const from = o.header ? 1 : 0, all = rows.slice(from), body = all.slice(0, MOST_TASKS), here = inPlan(tasks), cell = (r: string[], n: number | undefined) => (n === undefined ? "" : clean(r[n]));
  // Without a column for dates, one may stand at the end of the words.
  const ends = body.map(r => (o.columns.due === undefined && o.today ? dateAtEnd(cell(r, o.columns.text), { today: o.today, ...(o.order ? { order: o.order } : {}) }) : null)), dates = o.columns.due === undefined ? ends.map(e => e?.date ?? "") : body.map(r => cell(r, o.columns.due)), seen = orderIn(dates), order = o.order ?? (seen === "day" || seen === "month" ? seen : undefined);
  const names = new Map<string, string[]>(); for (const p of o.people ?? []) names.set(plain(p.name), [...(names.get(plain(p.name)) ?? []), p.id]);
  const met = new Map<string, number>(), nameOf = new Map((o.people ?? []).map(p => [p.id, p.name]));
  const sameOwner = (a: Owner | undefined, b: Owner) => Boolean(a) && ((a!.person !== undefined && a!.person === b.person) || plain(a!.name ?? nameOf.get(a!.person ?? "") ?? "") === plain(b.name ?? nameOf.get(b.person ?? "") ?? "-"));
  // "30 days after the start" and the date it falls on are the same date.
  const sameDay = (a: When | undefined, b: When) => { if (!a) return false; const [x, y] = [momentFor(a, plan.events, plan.zone), momentFor(b, plan.events, plan.zone)]; return !("problem" in x) && !("problem" in y) && x.day === y.day && x.time === y.time; };
  const out = body.map((r, n): Row => {
    const row = n + from + 1, dated = dates[n]!, due = readDate(dated, { ...(order ? { order } : {}), ...(o.event ? { event: o.event } : {}), ...(o.excel ? { excel: true } : {}), ...(o.today ? { today: o.today } : {}) }), words = ends[n] && !(due && "problem" in due) ? ends[n]!.text : cell(r, o.columns.text), notes: string[] = [], fields: Partial<TaskFields> = {};
    if (!words) return { row, kind: "empty", on: false, fields, changes: [], notes: r.some(c => clean(c)) ? ["This row has no task written in it."] : [] };
    fields.text = words;
    // A name that fits one person is that person. Two people with one name are never guessed at.
    const who = cell(r, o.columns.owner); if (who) { const ids = names.get(plain(who)) ?? []; fields.owner = ids.length === 1 ? { person: ids[0]! } : { name: who }; if (ids.length > 1) notes.push(`Several people are called "${who}". Choose the right one after adding this.`); }
    const source = dated && !/^\d{4}-\d\d-\d\d/.test(dated) && !(o.excel && /^\d+(\.\d+)?$/.test(dated)) && !(due && "problem" in due) ? { dateFrom: dated } : {};
    if (due && "problem" in due) notes.push(due.problem); else if (due) { const m = momentFor(due.when, plan.events, plan.zone); if ("problem" in m) notes.push(m.problem); else fields.when = due.when; if (due.odd) notes.push(due.odd); }
    const goal = cell(r, o.columns.goal); if (goal) fields.goal = { text: goal };
    const note = cell(r, o.columns.note); if (note) fields.note = note;
    const status = cell(r, o.columns.status); if (status) { const s = said(STATUS_WORDS, status); if (s && STATUSES.includes(s)) fields.status = s; else notes.push(`PACT doesn't know the status "${status.slice(0, 40)}".`); }
    const first = cell(r, o.columns.priority); if (first) { const p = said(PRIORITY_WORDS, first); if (p && PRIORITIES.includes(p)) fields.priority = p; else notes.push(`PACT doesn't know the priority "${first.slice(0, 40)}".`); }
    for (const [f, at] of Object.entries(o.columns.fields ?? {})) { const v = cell(r, at); if (v) fields.fields = { ...fields.fields, [f]: v }; }
    const key = cell(r, o.columns.id), byId = key ? here.find(t => t.id === key) : undefined, alike = here.filter(t => bare(t.text) === bare(words)), mark = byId ? `id ${byId.id}` : `text ${bare(words)}`, before = met.get(mark);
    if (before !== undefined) return { row, kind: "repeated", on: false, fields, changes: [], ...source, notes: [`The same as row ${before}.`, ...notes] };
    met.set(mark, row);
    const task = byId ?? (alike.length === 1 ? alike[0] : undefined);
    if (!task) { if (alike.length > 1) return { row, kind: "repeated", on: false, fields, changes: [], ...source, notes: ["The plan has several tasks with these words, so PACT can't tell which one this is.", ...notes] }; return { row, kind: "new", on: true, fields, changes: [], ...source, notes }; }
    // An empty cell never takes something away.
    const now = task as unknown as Record<string, unknown>, changes: Row["changes"] = [];
    for (const [f, v] of Object.entries(fields)) {
      if (f === "fields") { for (const [k, x] of Object.entries(v as Record<string, string>)) if (task.fields?.[k] !== x) changes.push({ field: `fields.${k}`, was: task.fields?.[k], now: x }); continue; }
      const alikeNow = f === "goal" ? task.goal?.text === (v as { text: string }).text : f === "text" ? bare(task.text) === bare(words) : f === "owner" ? sameOwner(task.owner, v as Owner) : f === "when" ? sameDay(task.when, v as When) : now[f] === v;
      if (!alikeNow) changes.push({ field: f, was: now[f], now: v });
    }
    return changes.length ? { row, kind: "changed", on: false, fields, task: task.id, changes, ...source, notes } : { row, kind: "repeated", on: false, fields, task: task.id, changes, ...source, notes: ["Already in the plan.", ...notes] };
  });
  const asks = !order && dates.some(d => { const r = readDate(d, { ...(o.excel ? { excel: true } : {}), ...(o.today ? { today: o.today } : {}) }); return r !== null && "problem" in r && r.problem.includes("two dates"); });
  return { rows: out, more: all.length - body.length, askOrder: asks };
}
// Turns the rows a person picked into new tasks and changes. Changes go through the same door as any edit, so nobody's work gets lost.
export function take(p: Preview, picked: number[], tasks: Task[], { newId, file, order }: { newId(): string; file: string; order: number }): { add: (TaskFields & { id: string })[]; change: { id: string; base: Task; mine: TaskFields }[] } {
  const chosen = p.rows.filter(r => picked.includes(r.row) && (r.kind === "new" || r.kind === "changed")), add: (TaskFields & { id: string })[] = [], change: { id: string; base: Task; mine: TaskFields }[] = [];
  for (const r of chosen) {
    if (r.kind === "new") { add.push({ status: "open", ...r.fields, text: r.fields.text!, id: newId(), order: order + add.length + 1, origin: { from: "import", ref: file } }); continue; }
    const base = tasks.find(t => t.id === r.task); if (!base) continue;
    const { goal, fields, ...rest } = r.fields, changed = new Set(r.changes.map(c => c.field)), mine: TaskFields = { ...base, ...Object.fromEntries(Object.entries(rest).filter(([k]) => changed.has(k))) };
    if (goal && changed.has("goal")) mine.goal = { ...base.goal, ...goal };
    if (fields) mine.fields = { ...base.fields, ...fields };
    change.push({ id: base.id, base, mine });
  }
  return { add, change };
}

// ---------- Out again ----------
// A cell that begins like a formula gets a ' in front, so a spreadsheet shows it and doesn't run it. Bringing it in takes the ' off again.
const cellOut = (v: string) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function planAsTable(tasks: Task[], plan: { events: PlanEvent[]; zone: string }, own: OwnField[], nameOf: (person: string) => string): string {
  const head = ["ID", "Task", "Owner", "Due", "Goal", "Status", "Priority", "Note", ...own.map(f => f.label)];
  return `\uFEFF${[head, ...inPlan(tasks).map(t => { const m = t.when ? momentFor(t.when, plan.events, plan.zone) : null; return [t.id, t.text, t.owner?.person ? nameOf(t.owner.person) : t.owner?.name ?? "", m && !("problem" in m) ? `${m.day}${m.time ? ` ${m.time}` : ""}` : "", t.goal?.text ?? "", t.status, t.priority ?? "", t.note ?? "", ...own.map(f => t.fields?.[f.id] ?? "")]; })].map(r => r.map(cellOut).join(",")).join("\r\n")}\r\n`;
}

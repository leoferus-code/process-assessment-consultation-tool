import assert from "node:assert/strict";
import { test } from "node:test";
import { readTable } from "../../../app/src/upload.ts";
import { dateAtEnd, guessColumns, orderIn, planAsTable, preview, readDate, take } from "../bring.ts";
import type { Options } from "../bring.ts";
import { checkTask, mergeTask } from "../plan.ts";
import type { Task } from "../plan.ts";

const plan = { zone: "UTC", events: [{ id: "s", label: "The start", day: "2026-01-01" }] }, task = (id: string, text: string, more: Partial<Task> = {}): Task => ({ id, revision: 1, text, status: "open", order: 1, origin: { from: "own" }, ...more });
const when = (cell: string, o = {}) => { const r = readDate(cell, o); return r && "when" in r ? r.when : r; };

test("dates are read as people write them, and nothing is guessed", () => {
  assert.deepEqual(["2026-12-31", "2026-12-31 14:30", "31 Dec 2026", "December 31, 2026", "12/31/2026", "31.12.2026", "12/31/26 2:30 PM"].map(c => when(c)), [{ day: "2026-12-31" }, { day: "2026-12-31", time: "14:30" }, ...Array(4).fill({ day: "2026-12-31" }), { day: "2026-12-31", time: "14:30" }]);
  assert.match((readDate("3/4/2026") as { problem: string }).problem, /two dates/);
  assert.deepEqual([when("3/4/2026", { order: "day" }), when("3/4/2026", { order: "month" })], [{ day: "2026-04-03" }, { day: "2026-03-04" }]);
  assert.deepEqual([when("46387", { excel: true }), when("46387.5", { excel: true })], [{ day: "2026-12-31" }, { day: "2026-12-31", time: "12:00" }]);
  for (const bad of ["2026-02-30", "soon", "46387", "31 Foo 2026", "2026-12-31 25:00", "13/13/2026"]) assert("problem" in (readDate(bad) as object), bad);
  assert.deepEqual(when("30 days", { event: "s" }), { after: { event: "s", amount: 30, unit: "days" } }); assert("problem" in (readDate("30 days") as object));
  assert.deepEqual([orderIn(["3/4/2026", "25/4/2026"]), orderIn(["3/4/2026", "4/25/2026"]), orderIn(["3/4/2026"]), orderIn(["25/4/2026", "4/25/2026"])], ["day", "month", "either", "both"]);
});
test("the preview shows what is new, what changes, what repeats and what is empty, and adds nothing", () => {
  const rows = readTable('Task,Owner,Due date,Status,Room\nCall the desk,Ana,2026-05-01,open,3\n"Check, then sign",Bo,,done,\nCall the desk.,Ana,2026-05-01,,\nWrite the list,Ana,2026-06-01,,\n,Ana,,,\n'), own = [{ id: "room", label: "Room" }], g = guessColumns(rows, own);
  assert.deepEqual(g, { header: true, columns: { text: 0, owner: 1, due: 2, status: 3, fields: { room: 4 } } });
  const now = [task("t1", "Write the list", { when: { day: "2026-05-20" }, note: "Keep me" })], p = preview(rows, now, { ...g, people: [{ id: "p1", name: "Ana" }] }, plan);
  assert.deepEqual(p.rows.map(r => [r.row, r.kind, r.on]), [[2, "new", true], [3, "new", true], [4, "repeated", false], [5, "changed", false], [6, "empty", false]]);
  assert.deepEqual([p.rows[0]!.fields.owner, p.rows[1]!.fields.owner, p.rows[1]!.fields.status, p.rows[0]!.fields.fields], [{ person: "p1" }, { name: "Bo" }, "completed", { room: "3" }]);
  let n = 0; const t = take(p, [2, 5], now, { newId: () => `n${++n}`, file: "list.csv", order: 7 });
  assert.deepEqual([t.add.map(x => [x.id, x.text, x.order, x.origin]), t.change.length], [[["n1", "Call the desk", 8, { from: "import", ref: "list.csv" }]], 1]);
  assert.deepEqual(checkTask((({ id: _i, ...f }) => f)(t.add[0]!), { ...plan, tasks: now }), []);
  // A change goes through the same merging, so what somebody else did in the meantime stays.
  const { base, mine } = t.change[0]!, r = mergeTask(base, mine, { ...base, status: "in progress" });
  assert.deepEqual([r.clashes, r.value.status, r.value.when, r.value.note], [[], "in progress", { day: "2026-06-01" }, "Keep me"]);
});
test("two people with one name, and two tasks with the same words, are never guessed at", () => {
  const o: Options = { columns: { text: 0, owner: 1 }, header: false, people: [{ id: "p1", name: "Ana" }, { id: "p2", name: "ana" }] }, p = preview([["Call", "Ana"], ["Look", "Ana"]], [task("a", "Look"), task("b", "look.")], o, plan);
  assert.deepEqual([p.rows[0]!.fields.owner, p.rows[0]!.notes.length, p.rows[1]!.kind, p.rows[1]!.on], [{ name: "Ana" }, 1, "repeated", false]);
});
test("a column of dates that can be read in two ways asks the person", () => {
  const rows = [["Task", "Due"], ["A", "3/4/2026"], ["B", "5/6/2026"]], g = guessColumns(rows);
  assert.equal(preview(rows, [], g, plan).askOrder, true); assert.equal(preview(rows, [], g, plan).rows[0]!.fields.when, undefined);
  const p = preview(rows, [], { ...g, order: "month" }, plan); assert.deepEqual([p.askOrder, p.rows[0]!.fields.when], [false, { day: "2026-03-04" }]);
});
test("a plan goes out as a table and comes back as the same plan, and no cell can run as a formula", () => {
  const tasks = [task("a", '=HYPERLINK("http://x")', { order: 1, owner: { person: "p1" }, when: { after: { event: "s", amount: 1, unit: "months" } } }), task("b", 'Say "yes", then\nsign', { order: 2, goal: { text: "All" }, priority: "low", fields: { room: "3" } })], own = [{ id: "room", label: "Room" }], file = planAsTable(tasks, plan, own, () => "Ana");
  assert.equal(/(^|,|\n)"?=/.test(file), false);
  const rows = readTable(file.replace(/^\uFEFF/, "")), p = preview(rows, tasks, { ...guessColumns(rows, own), people: [{ id: "p1", name: "Ana" }] }, plan);
  assert.deepEqual(p.rows.map(r => [r.kind, r.task, r.changes]), [["repeated", "a", []], ["repeated", "b", []]]);
});
test("a very long file is cut, and that is said", () => { const p = preview(Array.from({ length: 600 }, (_, n) => [`Task ${n}`]), [], { columns: { text: 0 }, header: false }, plan); assert.deepEqual([p.rows.length, p.more], [500, 100]); });

// ---------- The way people write dates ----------
test("dates as people write them, without a year the next such day, and a question when in doubt", () => {
  const today = "2026-12-25", read = (c: string) => { const r = readDate(c, { today }); return r === null ? "no date" : "when" in r ? [(r.when as { day: string }).day, (r.when as { time?: string }).time].filter(Boolean).join(" ") : r.problem.includes("two dates") ? "ask" : "?"; }; // a Friday
  const list: [string, string][] = [["January 12", "2027-01-12"], ["Jan 12 2027", "2027-01-12"], ["Jan 12, 2028", "2028-01-12"], ["1/13/2027", "2027-01-13"], ["the 12th of January", "2027-01-12"], ["the 12th of January 2028", "2028-01-12"], ["12 Dec", "2027-12-12"], ["December 25", "2026-12-25"], ["Tuesday, January 12", "2027-01-12"], ["today", "2026-12-25"], ["tomorrow", "2026-12-26"], ["Tomorrow at 3 pm", "2026-12-26 15:00"], ["next Friday", "2027-01-01"], ["Monday", "2026-12-28"], ["Feb 29", "2028-02-29"], ["13/4", "2027-04-13"], ["no date", "no date"], ["TBD", "no date"], ["3/4", "ask"], ["1/12/2027", "ask"], ["February 30", "?"], ["Mark 5", "?"], ["soon", "?"], ["Maybe 4", "?"]];
  for (const [cell, day] of list) assert.equal(read(cell), day, cell); assert.equal((readDate("3/4", { today, order: "month" }) as { when: { day: string } }).when.day, "2027-03-04");
});
test("a date at the end of a line is taken out of the words, and a word that only looks like one stays", () => {
  const end = (line: string) => { const r = dateAtEnd(line, { today: "2026-12-25" }); return r ? `${r.text} | ${r.date}` : null; };
  assert.deepEqual(["Order new gloves, January 12", "Call Ana by next Friday", "Call Ana tomorrow", "Ship it (Jan 5 2027)", "Order tape - 12th of March.", "Buy paper, no date", "Order gloves, 3/4"].map(end), ["Order new gloves | January 12", "Call Ana | next Friday", "Call Ana | tomorrow", "Ship it | Jan 5 2027", "Order tape | 12th of March", "Buy paper | no date", "Order gloves | 3/4"]);
  for (const line of ["Talk about Friday", "Read chapter 3/4", "Fix the 2026-12-31 report", "We start in May", "Clean the room for 2 hours", "January 12", "Buy 12 gloves"]) assert.equal(end(line), null, line);
  const rows = (list: string[], more = {}) => preview(list.map(x => [x]), [], { columns: { text: 0 }, header: false, today: "2026-12-25", ...more }, plan), one = rows(["Order new gloves, January 12", "Order tape, 3/4", "Water the plants"]);
  assert.deepEqual(one.rows.map(r => [r.fields.text, r.fields.when, r.dateFrom]), [["Order new gloves", { day: "2027-01-12" }, "January 12"], ["Order tape, 3/4", undefined, undefined], ["Water the plants", undefined, undefined]]); assert.equal(one.askOrder, true); assert.match(one.rows[1]!.notes[0]!, /two dates/); assert.deepEqual([rows(["Order tape, 3/4"], { order: "day" }).rows[0]!.fields.when, rows(["Order tape, 3/4"], { order: "day" }).rows[0]!.fields.text], [{ day: "2027-04-03" }, "Order tape"]);
  // With a column for dates, the words are left alone, and "no date" is no mistake.
  const table = preview([["Call Ana tomorrow", "no date"], ["Paint", "Jan 12"]], [], { columns: { text: 0, due: 1 }, header: false, today: "2026-12-25" }, plan).rows; assert.deepEqual(table.map(r => [r.fields.text, r.fields.when, r.notes.length]), [["Call Ana tomorrow", undefined, 0], ["Paint", { day: "2027-01-12" }, 0]]);
});

test("a day of the week that doesn't fit the date is said before anything is added", () => {
  const today = "2026-12-25", odd = (c: string) => (readDate(c, { today }) as { odd?: string }).odd ?? null;
  assert.equal(odd("Friday, January 2"), '"Friday, January 2" doesn\'t fit: January 2, 2027 is a Saturday. Check the date.'); assert.match(odd("Mon 2026-12-29")!, /December 29, 2026 is a Tuesday/); assert.match(odd("Wed, 1/2/2027 9:00") ?? "two ways", /two ways|Saturday/);
  for (const good of ["Saturday, January 2", "Sat Jan 2", "Friday 3pm", "Friday", "next Friday", "Tuesday 2026-12-29 09:00", "January 2"]) assert.equal(odd(good), null, good);
  const p = preview([["Order gloves, Friday, January 2"], ["Order rope, Saturday, January 2"]], [], { columns: { text: 0 }, header: false, today }, { events: [], zone: "UTC" });
  assert.deepEqual(p.rows.map(r => [r.fields.text, (r.fields.when as { day: string }).day, r.notes.length]), [["Order gloves", "2027-01-02", 1], ["Order rope", "2027-01-02", 0]]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { readTable } from "../../../app/src/upload.ts";
import { guessColumns, orderIn, planAsTable, preview, readDate, take } from "../bring.ts";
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

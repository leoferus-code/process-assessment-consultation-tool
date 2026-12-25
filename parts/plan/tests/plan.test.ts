import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { dice } from "../../../engine/tests/dice.ts";
import type { Template } from "../../../engine/src/index.ts";
import { libraryFor, pick, presetsOf, settings } from "../library.ts";
import { answerDraft, checkTask, circle, dueOf, forOwner, fromSaved, inPlan, lookAgain, mergeTask, placeAfter, waitsFor, whatMoved } from "../plan.ts";
import type { Plan, Task, TaskFields } from "../plan.ts";
import { momentFor, schedule } from "../time.ts";

const kits = new URL("../../../kits/", import.meta.url), all = readdirSync(kits).map(d => new URL(`${d}/template.json`, kits)).filter(existsSync).map(f => JSON.parse(readFileSync(f, "utf8")) as Template);
const task = (id: string, more: Partial<Task> = {}): Task => ({ id, revision: 1, text: `Task ${id}`, status: "open", order: 1, origin: { from: "own" }, ...more }), plan = (...tasks: Task[]): Plan => ({ zone: "America/New_York", events: [{ id: "s", label: "The start", day: "2026-03-02", time: "09:00" }], tasks });
const fields = ({ id: _i, revision: _r, ...f }: Task): TaskFields => f;

test("a complete task passes, and each mistake is said in words", () => {
  const p = plan(task("a"), task("b"));
  assert.deepEqual(checkTask(fields(task("a", { owner: { person: "x" }, when: { after: { event: "s", amount: 2, unit: "hours" } }, goal: { text: "All", met: 4, of: 4 }, baseline: { met: 1, of: 4 }, window: { amount: 3, unit: "months" }, needs: ["b"], priority: "high", fields: { room: "3" } })), p, "a"), []);
  const wrong = (more: Partial<Task>) => checkTask(fields(task("a", more)), p, "a").map(x => x.at);
  assert.deepEqual([wrong({ text: " " }), wrong({ owner: { person: "x", name: "y" } }), wrong({ when: { day: "2026-02-30" } }), wrong({ baseline: { met: 5, of: 4 } }), wrong({ needs: ["a"] }), wrong({ needs: ["zzz"] }), wrong({ status: "maybe" })], [["text"], ["owner"], ["when"], ["baseline"], ["needs"], ["needs"], ["status"]]);
  assert.equal(checkTask({ ...fields(task("a")), score: 3 }, p).length, 1, "a setting PACT doesn't know");
});
test("tasks that wait for each other in a circle are refused", () => {
  assert.deepEqual(circle([{ id: "a", needs: ["b"] }, { id: "b", needs: ["c"] }, { id: "c" }]), []);
  assert.deepEqual(circle([{ id: "a", needs: ["b"] }, { id: "b", needs: ["c"] }, { id: "c", needs: ["b"] }]), ["b", "c"]);
  assert.equal(checkTask(fields(task("a", { needs: ["b"] })), plan(task("a"), task("b", { needs: ["a"] })), "a")[0]!.at, "needs");
  const long = Array.from({ length: 20000 }, (_, n) => ({ id: `${n}`, needs: [`${n + 1}`] })); assert.deepEqual(circle(long), []);
});
test("what a task waits for: finished and removed tasks hold nobody up, and a stopped one is named", () => {
  const w = waitsFor({ needs: ["a", "b", "c", "d"] }, [task("a", { status: "completed" }), task("b", { removed: true }), task("c"), task("d", { status: "stopped" })]);
  assert.deepEqual([w.open.map(t => t.id), w.stopped.map(t => t.id)], [["c"], ["d"]]);
});
test("moving a task changes only that task, also after many moves in the same spot", () => {
  let tasks = ["a", "b", "c"].map((id, n) => task(id, { order: n + 1 })), fresh = 0;
  for (let n = 0; n < 200; n++) { const moving = n % 2 ? "b" : "c", r = placeAfter(tasks, moving, "a"); if (r.fresh) fresh++; tasks = tasks.map(t => (r.fresh ? { ...t, order: r.fresh[t.id]! } : t.id === moving ? { ...t, order: r.order } : t)); assert.deepEqual(inPlan(tasks).map(t => t.id), n % 2 ? ["a", "b", "c"] : ["a", "c", "b"]); }
  assert(fresh > 0);
  assert.equal(placeAfter(tasks, "c", null).order < Math.min(...tasks.map(t => t.order)), true);
});

// ---------- Two people ----------
test("two people change different things in one task, and both stay", () => {
  const base = fields(task("a", { needs: ["x"], fields: { room: "1", floor: "2" } })), r = mergeTask(base, { ...base, text: "Mine", needs: ["x", "y"], fields: { room: "9", floor: "2" } }, { ...base, status: "in progress", needs: ["z"], fields: { room: "1", floor: "3" } });
  assert.deepEqual([r.clashes, r.value.text, r.value.status, r.value.needs, r.value.fields], [[], "Mine", "in progress", ["z", "y"], { room: "9", floor: "3" }]);
});
test("two people change the same thing: the saved one stays, and mine is given back", () => {
  const base = fields(task("a")), r = mergeTask(base, { ...base, text: "Mine" }, { ...base, text: "Theirs" });
  assert.deepEqual([r.value.text, r.clashes], ["Theirs", [{ field: "text", mine: "Mine", theirs: "Theirs" }]]);
});
test("taking a task out never throws away what somebody just wrote in it", () => {
  const base = fields(task("a")), gone = { ...base, removed: true }, wrote = { ...base, text: "New words" };
  for (const r of [mergeTask(base, gone, wrote), mergeTask(base, wrote, gone)]) { assert.equal(r.value.removed, undefined); assert.equal(r.value.text, "New words"); assert.deepEqual(r.clashes.map(c => c.field), ["removed"]); }
  assert.equal(mergeTask(base, gone, base).value.removed, true);
  assert.equal(mergeTask(base, gone, { ...base, order: 5 }).value.removed, true, "moving it isn't writing in it");
  assert.equal(mergeTask(gone, base, gone).value.removed, undefined, "bringing it back");
});
test("whatever two people do, nothing one of them wrote disappears without a word", () => {
  const roll = dice(311), values: Record<string, unknown[]> = { text: ["A", "B", "C"], status: ["open", "completed", "stopped"], priority: ["high", "low", undefined], note: ["n1", "n2", undefined], reviewer: ["p", "q", undefined], goal: [{ text: "g", met: 1, of: 2 }, { text: "h" }, undefined] };
  const change = (t: TaskFields): TaskFields => { const out = { ...t } as Record<string, unknown>; for (const [k, list] of Object.entries(values)) if (roll() < 0.4) { const v = list[Math.floor(roll() * list.length)]; if (v === undefined) delete out[k]; else out[k] = v; } return out as unknown as TaskFields; };
  const lost = (base: TaskFields, mine: TaskFields, theirs: TaskFields, r: { value: TaskFields; clashes: { field: string }[] }) => Object.keys(values).filter(k => { const [b, m, t, v] = [base, mine, theirs, r.value].map(x => JSON.stringify((x as unknown as Record<string, unknown>)[k])); return (m !== b && v !== m && !r.clashes.some(c => c.field === k)) || (t !== b && v !== t); });
  let caught = 0;
  for (let n = 0; n < 2000; n++) { const base = change(fields(task("a"))), mine = change(base), theirs = change(base); if (lost(base, mine, theirs, { value: mine, clashes: [] }).length) caught++; assert.deepEqual(lost(base, mine, theirs, mergeTask(base, mine, theirs)), []); }
  assert(caught > 500, "simply saving over it must be found");
});

// ---------- Drafts ----------
test("a rejected draft leaves the person's own words, and an accepted one keeps them", () => {
  const t = task("a", { text: "My words" }), no = answerDraft(t, { text: "Other words", basedOn: "My words" }, "reject") as Task, yes = answerDraft(t, { text: "Other words", basedOn: "My words" }, "accept") as Task;
  assert.deepEqual([no.text, no.original, no.history], ["My words", undefined, [{ suggestion: "Other words", decision: "reject" }]]);
  assert.deepEqual([yes.text, yes.original, yes.history!.length], ["Other words", "My words", 1]);
  assert("problem" in answerDraft({ ...t, text: "Newer words" }, { text: "Other words", basedOn: "My words" }, "accept"), "an old draft can't replace newer words");
  const base = fields(t), both = mergeTask(base, fields(yes), { ...base, text: "Somebody else's words" });
  assert.deepEqual([both.value.text, both.value.original, both.value.history!.length], ["Somebody else's words", undefined, 1]);
});
test("the owner of a task sees the task, and nothing behind it", () => {
  const t = task("a", { baseline: { met: 1, of: 4 }, findings: ["secret-finding"], goal: { text: "All four", met: 4, of: 4 }, reviewer: "secret-person", fields: { room: "3", why: "secret-why" }, needs: ["b"], origin: { from: "ai", ref: "secret-ref" } }), seen = forOwner(t, plan(t, task("b", { text: "secret-task" })), [{ id: "room", label: "Room", forOwner: true }, { id: "why", label: "Why" }]);
  assert.equal(/secret|baseline|"met"/.test(JSON.stringify(seen)), false, JSON.stringify(seen));
  assert.deepEqual([seen.waits, seen.goal, seen.fields], [true, "All four", [{ label: "Room", value: "3" }]]);
});
test("actions saved before plans existed open as tasks", () => {
  const t = fromSaved({ id: "x", text: "Try it", source: "agent", owner: "Ana", due: "2026-05-01", target: "All of them", finding: "f" }, [{ status: "open" }, { status: "completed" }], 1);
  assert.deepEqual([t.status, t.origin.from, t.owner, dueOf(t, plan()), t.findings], ["completed", "ai", { name: "Ana" }, { day: "2026-05-01" }, ["f"]]);
  assert.deepEqual(checkTask(fields(t), plan(t), "x"), []);
});
test("the history says which fields moved, whatever order they were saved in", () => {
  const a = fields(task("a", { goal: { text: "x", met: 1, of: 2 } }));
  assert.deepEqual([whatMoved(null, a), whatMoved(a, { ...a, goal: { of: 2, met: 1, text: "x" } }), whatMoved(a, { ...a, status: "completed" })], [["added"], [], ["status"]]);
});
test("the day to look again counts from when the work was finished", () => {
  assert.deepEqual(lookAgain({ window: { amount: 3, unit: "months" } }, { day: "2026-11-30" }, "UTC"), { day: "2027-02-28" });
  assert.equal(lookAgain({}, { day: "2026-11-30" }, "UTC"), null);
});

// ---------- Ready-made tasks ----------
test("every project has schedules and a library that can be read, and the example's steps give its dates", () => {
  for (const kit of all) { assert(presetsOf(kit).length > 0); assert.deepEqual(settings(kit.modules?.find(m => m.id === "plan")?.settings, kit), []); for (const r of libraryFor(kit)) assert(r.text.trim()); }
  const steps = all.map(k => (k.actions as { example?: { milestones?: { after: { amount: number; unit: "days" }; task: string }[] } } | undefined)?.example?.milestones).find(Boolean)!;
  assert.deepEqual(steps.map(s => momentFor({ after: { event: "s", ...s.after } }, plan().events, "America/New_York")), [{ day: "2026-03-02", time: "11:00" }, { day: "2026-03-09", time: "09:00" }, { day: "2026-06-02", time: "09:00" }]); // 2 hours, 7 days, 3 months
  assert.deepEqual(schedule([], presetsOf(all[0]!)[0]!, "s", plan().events, "UTC"), []);
});
test("the library is data: it is checked, and picking two keeps what waits for what", () => {
  const kit = { id: "k", version: "1.0.0", items: [{ id: "q1", text: "?", fix: "Do the fix", mustHave: true }], sources: [{ id: "s1", title: "S" }] } as Template, own = { library: [{ id: "one", text: "First", after: { amount: 2, unit: "hours" } }, { id: "two", text: "Then", needs: ["one"], source: "s1", items: ["q1"] }], fields: [{ id: "room", label: "Room", forOwner: true }] };
  assert.deepEqual(settings(own, kit), []);
  assert.equal(settings({ library: [{ id: "a", text: "A", needs: ["b"] }, { id: "b", text: "B", needs: ["a"], source: "none", items: ["zz"] }] }, kit).length, 3);
  assert.equal(settings({ library: [{ id: "a", text: "A" }, { id: "a", text: "B" }] }, kit).length, 1); assert.equal(settings({ libary: [] }, kit).length, 1);
  const lib = libraryFor({ ...kit, modules: [{ id: "plan", settings: own }] }, "q1"); assert.deepEqual(lib.map(r => r.id), ["two", "fix:q1", "one"]);
  let n = 0; const made = pick(lib, ["one", "two"], { event: "s", order: 4, newId: () => `n${++n}` }), one = made.find(t => t.text === "First")!, two = made.find(t => t.text === "Then")!;
  assert.deepEqual([two.needs, one.when, made.map(t => t.order), two.origin], [[one.id], { after: { event: "s", amount: 2, unit: "hours" } }, [5, 6], { from: "library", ref: "two" }]);
  assert.equal(pick(lib, ["two"], { order: 0, newId: () => "x" })[0]!.needs, undefined);
});

// One plan with tasks. This file decides nothing about who may open it. The server does that.
import { checkShape, decideSuggestion, Shapes } from "../../engine/src/index.ts";
import type { Count, Problem } from "../../engine/src/index.ts";
import { momentFor, UNITS } from "./time.ts";
import type { Moment, PlanEvent, When } from "./time.ts";

export const STATUSES = ["open", "in progress", "completed", "stopped"], PRIORITIES = ["high", "normal", "low"], ORIGINS = ["library", "import", "own", "ai"];
export type Origin = { from: "library" | "import" | "own" | "ai"; ref?: string }; // ref: which ready-made task, or which file
export interface Owner { person?: string; name?: string } // someone in the project, or any other name
export interface Goal { text?: string; met?: number; of?: number; better?: "higher" | "lower" }
export interface Measure { id: string; text: string; version?: string } // what is counted. The same id before and after means the same thing was measured.
export interface TaskFields {
  text: string; owner?: Owner; when?: When; goal?: Goal; baseline?: Count; measure?: Measure; window?: { amount: number; unit: string }; reviewer?: string; reviewerName?: string; // reviewer: a person in the project. reviewerName: anybody else, in words
 
  status: string; priority?: string; needs?: string[]; fields?: Record<string, string>; findings?: string[]; note?: string; reply?: string; // note: from whoever plans. reply: from whoever does the task. One never replaces the other
  order: number; removed?: boolean; origin: Origin;
  original?: string; history?: { suggestion: string; decision: string }[]; // drafts that were offered, and what was decided
}
export interface Task extends TaskFields { id: string; revision: number }
export interface Plan { zone: string; events: PlanEvent[]; tasks: Task[] }

const { text, words, whole, yes, oneOf, list, map, group, either, number } = Shapes, count = { "met!": whole, "of!": whole };
export const MOST_TASKS = 500, LONGEST_TASK = 2000;
export const TASK_SHAPE = group({
  "text!": words, owner: group({ person: words, name: words }), when: either(group({ day: words, time: words, after: group({ "event!": words, "amount!": whole, "unit!": oneOf(...UNITS) }) })), goal: group({ text, met: whole, of: whole, better: oneOf("higher", "lower") }), baseline: group(count),
  measure: group({ "id!": words, "text!": words, version: text }), window: group({ "amount!": whole, "unit!": oneOf(...UNITS) }), reviewer: words, reviewerName: words, "status!": oneOf(...STATUSES), priority: oneOf(...PRIORITIES), needs: list(words), fields: map(text), findings: list(words), note: text, reply: text,
  "order!": number, removed: yes, "origin!": group({ "from!": oneOf(...ORIGINS), ref: text }), original: text, history: list(group({ "suggestion!": text, "decision!": text })),
});

const id = (t: { id: string }) => t.id;
// Which tasks wait for each other in a circle, so none of them could ever start.
export function circle(tasks: { id: string; needs?: string[] }[]): string[] {
  const all = new Map(tasks.map(t => [t.id, t])), state = new Map<string, 1 | 2>();
  for (const start of tasks) {
    if (state.has(start.id)) continue;
    const way: { id: string; next: number }[] = [{ id: start.id, next: 0 }]; state.set(start.id, 1);
    while (way.length) {
      const here = way.at(-1)!, needs = all.get(here.id)?.needs ?? [], want = needs[here.next++];
      if (want === undefined) { state.set(here.id, 2); way.pop(); continue; }
      if (state.get(want) === 1) return way.slice(way.findIndex(w => w.id === want)).map(id);
      if (!state.has(want) && all.has(want)) { state.set(want, 1); way.push({ id: want, next: 0 }); }
    }
  }
  return [];
}

export function checkTask(task: unknown, plan: { events: PlanEvent[]; zone: string; tasks: { id: string; needs?: string[] }[] }, own?: string): Problem[] {
  const { unknown, broken } = checkShape(task, TASK_SHAPE), out = [...unknown, ...broken], say = (at: string, message: string) => { out.push({ at, message }); };
  if (out.length) return out;
  const t = task as TaskFields, known = new Set(plan.tasks.map(id));
  if (t.text.length > LONGEST_TASK) say("text", `Keep a task under ${LONGEST_TASK} letters.`);
  if (t.owner && Boolean(t.owner.person) === Boolean(t.owner.name)) say("owner", "Choose one person, or type one name.");
  if (t.reviewer && t.reviewerName) say("reviewer", "Choose one person to check it, or type one name.");
  if (t.when) { if ("after" in t.when && ("day" in t.when || "time" in t.when)) say("when", "Use an exact date, or a time after a start. Not both."); else { const m = momentFor(t.when, plan.events, plan.zone); if ("problem" in m) say("when", m.problem); } }
  const sound = (c: { met?: number; of?: number }) => c.of! > 0 && c.met! >= 0 && c.met! <= c.of!;
  if (t.baseline && !sound(t.baseline)) say("baseline", "A starting number needs both parts, such as 3 of 4.");
  if (t.goal && (t.goal.met !== undefined || t.goal.of !== undefined) && !sound(t.goal)) say("goal", "A goal in numbers needs both parts, such as 4 of 4.");
  if (t.window && t.window.amount < 1) say("window", "The time to wait before the check must be 1 or more.");
  if (own && t.needs?.includes(own)) say("needs", "A task can't wait for itself.");
  for (const n of t.needs ?? []) if (!known.has(n)) say("needs", "This task waits for a task that isn't in the plan.");
  if (own && !out.length && circle([...plan.tasks.filter(x => x.id !== own), { id: own, needs: t.needs ?? [] }]).includes(own)) say("needs", "These tasks wait for each other, so none of them could start.");
  return out;
}

export const dueOf = (t: { when?: When }, plan: { events: PlanEvent[]; zone: string }): Moment | null => { if (!t.when) return null; const m = momentFor(t.when, plan.events, plan.zone); return "problem" in m ? null : m; };
// What has to be finished first. A removed task holds nobody up. A stopped one is named, because a person has to decide.
export function waitsFor(task: { needs?: string[] }, tasks: Task[]): { open: Task[]; stopped: Task[] } {
  const need = tasks.filter(t => task.needs?.includes(t.id) && !t.removed && t.status !== "completed");
  return { open: need.filter(t => t.status !== "stopped"), stopped: need.filter(t => t.status === "stopped") };
}
export const inPlan = <T extends { order: number; removed?: boolean; id: string }>(tasks: T[]): T[] => tasks.filter(t => !t.removed).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
// How a person reads a plan: by date. Tasks on the same day, and those without a date, keep the order people gave them.
export const byDate = <T extends { due: Moment | null }>(tasks: T[]): T[] => { const key = (t: T) => (t.due ? `${t.due.day} ${t.due.time ?? ""}${t.due.second ? " 2" : ""}` : "~"); return tasks.map((t, n) => ({ t, n, k: key(t) })).sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.n - b.n)).map(x => x.t); };
// Moving a task changes only that task, so two people can move different ones. "fresh" is filled only when the numbers have no room left.
export function placeAfter(tasks: { id: string; order: number }[], moving: string, after: string | null): { order: number; fresh?: Record<string, number> } {
  const rest = tasks.filter(t => t.id !== moving).sort((a, b) => a.order - b.order), at = after === null ? 0 : rest.findIndex(t => t.id === after) + 1, before = rest[at - 1]?.order, next = rest[at]?.order;
  const order = before === undefined ? (next ?? 1) - 1 : next === undefined ? before + 1 : (before + next) / 2;
  if (order !== before && order !== next) return { order };
  const all = [...rest.slice(0, at).map(id), moving, ...rest.slice(at).map(id)], fresh = Object.fromEntries(all.map((x, n) => [x, n + 1]));
  return { order: fresh[moving]!, fresh };
}

// ---------- Two people, one plan ----------
export interface Clash { field: string; mine: unknown; theirs: unknown }
const same = (a: unknown, b: unknown) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
// The same settings in another order are the same settings.
function tidy(v: unknown): unknown { return Array.isArray(v) ? v.map(tidy) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, tidy(x)])) : v; }
const SETS = new Set(["needs", "findings"]);
// "base" is what I saw when I began, "mine" what I want, "theirs" what is saved now. Different fields both count. For the same field, theirs stays and mine is given back, so a person can choose.
export function mergeTask(base: TaskFields, mine: TaskFields, theirs: TaskFields): { value: TaskFields; clashes: Clash[] } {
  const value: Record<string, unknown> = {}, clashes: Clash[] = [], [b, m, t] = [base, mine, theirs] as unknown as [Record<string, unknown>, Record<string, unknown>, Record<string, unknown>];
  const take = (field: string, x: unknown, y: unknown, z: unknown): unknown => {
    if (same(y, z) || same(y, x)) return z;
    if (same(z, x)) return y;
    if (SETS.has(field)) { const was = (x ?? []) as string[], a = (y ?? []) as string[], c = (z ?? []) as string[]; return [...c.filter(v => !was.includes(v) || a.includes(v)), ...a.filter(v => !was.includes(v) && !c.includes(v))]; }
    clashes.push({ field, mine: y, theirs: z });
    return z;
  };
  for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
    if (k === "removed") continue;
    if (k === "fields") { const all = [b, m, t].map(v => (v.fields ?? {}) as Record<string, unknown>), out: Record<string, unknown> = {}; for (const f of new Set([...Object.keys(all[1]!), ...Object.keys(all[2]!)])) { const v = take(`fields.${f}`, all[0]![f], all[1]![f], all[2]![f]); if (v !== undefined) out[f] = v; } if (Object.keys(out).length) value.fields = out; continue; }
    // The words, their first version and the drafts offered belong together. Mixed, they would say somebody accepted words nobody wrote.
    if (k === "original" || k === "history") continue;
    const v = take(k, b[k], m[k], t[k]); if (v !== undefined) value[k] = v;
  }
  const words = clashes.some(c => c.field === "text") || same(m.text, b.text) ? t : m, drafts = [t, m].map(v => (v.history ?? []) as unknown[]), more = drafts[1]!.slice(((b.history ?? []) as unknown[]).length);
  if (words.original !== undefined) value.original = words.original;
  if (drafts[0]!.length + more.length) value.history = [...drafts[0]!, ...more];
  // Taking a task out never throws away what somebody else just wrote in it.
  const wrote = (v: Record<string, unknown>) => [...new Set([...Object.keys(b), ...Object.keys(v)])].some(k => k !== "removed" && k !== "order" && !same(b[k], v[k]));
  const [bb, mm, tt] = [b.removed === true, m.removed === true, t.removed === true], gone = mm === tt || mm === bb ? tt : mm;
  if (gone && !bb && (mm && !tt ? wrote(t) : tt && !mm ? wrote(m) : false)) clashes.push({ field: "removed", mine: mm, theirs: tt });
  else if (gone) value.removed = true;
  return { value: value as unknown as TaskFields, clashes };
}
// Which fields a change touched, for the history. Every saved version is kept whole beside it.
export const whatMoved = (before: TaskFields | null, after: TaskFields): string[] => (before ? [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => k !== "history" && !same((before as unknown as Record<string, unknown>)[k], (after as unknown as Record<string, unknown>)[k])).sort() : ["added"]);

// ---------- Drafts ----------
export interface Draft { text: string; basedOn?: string } // basedOn: the words the draft was made from
// The engine keeps what a person wrote. This also makes sure an old draft can't replace words written after it was made.
export function answerDraft<T extends TaskFields>(task: T, draft: Draft, decision: "accept" | "reject"): T | { problem: string } {
  if (decision === "accept" && draft.basedOn !== undefined && draft.basedOn !== task.text) return { problem: "Somebody changed this task after the draft was made. Read both, then ask for a new draft or change it yourself." };
  return decideSuggestion(task as never, draft.text, decision) as unknown as T;
}

// ---------- What the owner of a task sees ----------
export interface OwnField { id: string; label: string; forOwner?: boolean }
export interface OwnTask { id: string; text: string; status: string; due: Moment | null; zone: string; goal?: string; note?: string; reply?: string; waits: boolean; fields: { label: string; value: string }[]; revision: number }
// The task, and nothing behind it: no starting number, no finding, no source, no other task's words. A field of the project's own shows only if the project says so.
export function forOwner(task: Task, plan: Plan, fields: OwnField[] = []): OwnTask {
  return { id: task.id, text: task.text, status: task.status, due: dueOf(task, plan), zone: plan.zone, ...(task.goal?.text ? { goal: task.goal.text } : {}), ...(task.note ? { note: task.note } : {}), ...(task.reply ? { reply: task.reply } : {}), waits: waitsFor(task, plan.tasks).open.length > 0, fields: fields.filter(f => f.forOwner === true && task.fields?.[f.id]).map(f => ({ label: f.label, value: task.fields![f.id]! })), revision: task.revision };
}

// ---------- Actions saved before plans existed ----------
export function fromSaved(saved: { id: string; text: string; source?: string; finding?: string; owner?: string; due?: string; target?: string; window?: string; reviewer?: string; baseline?: Count; status?: string }, history: { status: string }[], order: number): Task {
  const from = saved.source === "agent" ? "ai" : saved.source === "library" || saved.source === "import" ? saved.source : "own", now = history.at(-1)?.status ?? saved.status ?? "open";
  return { id: saved.id, revision: Math.max(1, history.length), text: saved.text, order, origin: { from }, status: STATUSES.includes(now) ? now : "open", ...(saved.owner ? { owner: { name: saved.owner } } : {}), ...(saved.due ? { when: { day: saved.due } } : {}), ...(saved.target ? { goal: { text: saved.target } } : {}), ...(saved.baseline ? { baseline: saved.baseline } : {}), ...(saved.reviewer ? { reviewerName: saved.reviewer } : {}), ...(saved.window ? { note: saved.window } : {}), ...(saved.finding ? { findings: [saved.finding] } : {}) };
}
// When to look again: so long after the work was finished. Without a window nobody promised a day.
export function lookAgain(task: { window?: { amount: number; unit: string } }, finished: Moment, zone: string): Moment | null {
  if (!task.window) return null;
  const m = momentFor({ after: { event: "x", ...(task.window as { amount: number; unit: "days" }) } }, [{ id: "x", label: "", time: "09:00", ...finished }], zone);
  return "problem" in m ? null : { day: m.day };
}

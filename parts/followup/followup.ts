// Did it help? Three questions, and three answers that never mix: is the task done, was the goal met, and is there evidence that things got better.
// Why something changed is never claimed.
import { canClaimChange, judge, sampleChange } from "../../engine/src/index.ts";
import type { Count } from "../../engine/src/index.ts";

export interface Measure { id: string; text: string; version?: string } // version: how the question was asked. Another way of asking measures something else.
export interface Goal { text?: string; met?: number; of?: number; better?: "higher" | "lower" }
export interface Followed { id: string; status: string; goal?: Goal; baseline?: Count; measure?: Measure; finished?: string; lookOn?: string; startTimes?: string[]; doneAt?: string | null; lastDoneAt?: string | null; removed?: boolean } // startTimes: when the start or the measure was written or changed. doneAt, lastDoneAt: when the work was finished for the first and the last time. finished, lookOn: days. The plan works out lookOn.
export interface Check { id: string; at: string; met: number | null; of: number | null; measure?: Measure; collection?: string; note?: string; finding?: string; was?: Compared } // was: the start, the goal and the measure this look was compared with, as they were then. at: an ISO time. finding: the finding this round goes back to.

export interface Compared { baseline?: Count; goal?: Goal; measure?: Measure }
export type GoalAnswer = "not-checked" | "not-enough" | "met" | "missed";
export type Change = "not-checked" | "not-enough" | "no-start" | "other-measure" | "better" | "worse" | "same";
export interface Answers { done: boolean; goal: GoalAnswer; change: Change; numbers: { before: Count; after: Count; from: number; to: number; points: number; small: boolean } | null; cause: "not-known"; next: Decision[]; check: Check | null; changedSince: boolean } // changedSince: the task says something else now than when somebody looked
export type Decision = "close" | "adjust" | "continue";

const counted = (c: Pick<Check, "met" | "of"> | null | undefined): c is Count => Boolean(c) && Number.isInteger(c!.of) && Number.isInteger(c!.met) && c!.of! > 0 && c!.met! >= 0 && c!.met! <= c!.of!;
// The newest check counts. Older ones stay on file.
export const newest = (checks: Check[]): Check | null => checks.reduce<Check | null>((best, c) => (!best || c.at >= best.at ? c : best), null);
export const sameMeasure = (a?: Measure, b?: Measure): boolean => Boolean(a && b) && a!.id === b!.id && (a!.version ?? "") === (b!.version ?? "");

// Without numbers in the goal, everything that was looked at has to be right. With "3 of 4", that share is enough.
// When fewer were looked at than the goal names, the answer is given only if the ones nobody saw couldn't change it.
export function goalOf(task: Pick<Followed, "goal" | "status">, check: Check | null): GoalAnswer {
  if (!check) return "not-checked";
  if (!counted(check)) return "not-enough";
  const g = task.goal, lower = g?.better === "lower";
  if (g?.met === undefined || !g.of) { if (lower) return check.met === 0 ? "met" : "missed"; const t = judge({ status: task.status }, check).target; return t === "met" || t === "missed" ? t : "not-enough"; }
  const fits = (met: number, of: number) => (lower ? met * g.of! <= g.met! * of : met * g.of! >= g.met! * of);
  if (check.of >= g.of) return fits(check.met, check.of) ? "met" : "missed";
  const unseen = g.of - check.of, all = [fits(check.met, g.of), fits(check.met + unseen, g.of)];
  return all.every(Boolean) ? "met" : all.some(Boolean) ? "not-enough" : "missed";
}
const comparedWith = (t: Compared): string => JSON.stringify([t.baseline?.met, t.baseline?.of, t.goal?.met, t.goal?.of, t.goal?.better, t.measure?.id, t.measure?.text, t.measure?.version].map(x => x ?? null));
// A start that was written or changed after the work was finished, or after somebody had looked. It may be an honest correction. It is always said.
export const corrected = (task: Followed, checks: Check[]): boolean => { const from = [task.doneAt, ...checks.map(c => c.at)].filter((x): x is string => Boolean(x)).sort()[0]; return from !== undefined && (task.startTimes ?? []).some(t => t > from); };
// A look is judged by the start, the goal and the measure it was made with. Changing them later changes no answer: that takes a new look.
export function followUp(now: Followed, checks: Check[]): Answers {
  const check = newest(checks), was = check?.was, task: Followed = was ? { id: now.id, status: now.status, ...(was.baseline ? { baseline: was.baseline } : {}), ...(was.goal ? { goal: was.goal } : {}), ...(was.measure ? { measure: was.measure } : {}) } : now, changedSince = was !== undefined && comparedWith(was) !== comparedWith(now), goal = goalOf(task, check), done = judge({ status: task.status }).done, base = { done, goal, cause: "not-known" as const, check, numbers: null, changedSince };
  // Nothing to decide before somebody looked. Without enough evidence nothing can be closed.
  const next: Decision[] = goal === "not-checked" ? [] : goal === "not-enough" ? ["adjust", "continue"] : ["close", "adjust", "continue"];
  if (!check) return { ...base, change: "not-checked", next };
  if (!counted(check)) return { ...base, change: "not-enough", next };
  if (!canClaimChange({ baseline: task.baseline }, check) || !counted(task.baseline)) return { ...base, change: "no-start", next };
  if (!sameMeasure(task.measure, check.measure)) return { ...base, change: "other-measure", next };
  const say = (c: Count) => `${c.met} of ${c.of}`, s = sampleChange(say(task.baseline), say(check)), way = Math.sign(check.met * task.baseline.of - task.baseline.met * check.of) * (task.goal?.better === "lower" ? -1 : 1);
  return { ...base, change: way > 0 ? "better" : way < 0 ? "worse" : "same", numbers: { before: task.baseline, after: { met: check.met, of: check.of }, ...s }, next };
}

// ---------- Deciding ----------
export interface Decided { check: string; decision: Decision; reason: string; at: string; by: string; lookOn?: string | null } // lookOn: the day somebody chose to look again
export function decide(answers: Answers, decision: string, reason: string): string | null {
  if (!answers.next.length) return "Nobody has looked again yet, so there is nothing to decide. Add a check first.";
  if (!(answers.next as string[]).includes(decision)) return answers.goal === "not-enough" && decision === "close" ? "There isn't enough evidence to close this. Adjust the plan, or continue and look again." : `Choose one of: ${answers.next.join(", ")}.`;
  if (!reason.trim()) return "Say why. The reason is kept with the decision.";
  return reason.length > 2000 ? "Keep the reason under 2000 letters." : null;
}
// The same decision as one of the records the engine knows, so older pages and backups read it too.
export const asReview = (task: string, a: Answers, d: { decision: Decision; reason: string }) => ({ action: task, decision: d.decision, reason: d.reason.trim(), ...(a.check && counted(a.check) ? { met: a.check.met, of: a.check.of } : {}), ...(a.check?.collection ? { collection: a.check.collection } : {}) });

// ---------- What is waiting ----------
export type Waiting = "check-due" | "check-planned" | "check-undated" | "decide";
const lastOf = (decided: Decided[]) => decided.reduce<Decided | null>((b, d) => (!b || d.at >= b.at ? d : b), null);
// The day to look again. Once somebody looked and decided, only a day they chose counts, until the work is finished once more. undefined: nobody has to look.
export function lookDay(task: Followed, decided: Decided[]): string | null | undefined { const last = lastOf(decided); return !last || (task.lastDoneAt && task.lastDoneAt > last.at) ? task.lookOn ?? null : last.lookOn ?? undefined; }
// A finished task nobody looked at again stays on the list.
export function waiting(task: Followed, checks: Check[], decided: Decided[], today: string): Waiting | null {
  if (task.removed) return null;
  const check = newest(checks), last = lastOf(decided), day = lookDay(task, decided);
  if (last?.decision === "close" || task.status === "stopped") return null;
  if (check && last?.check !== check.id) return "decide";
  if (day === undefined || (task.status !== "completed" && day !== last?.lookOn)) return null;
  return day === null ? (task.status === "completed" ? "check-undated" : null) : day <= today ? "check-due" : "check-planned";
}

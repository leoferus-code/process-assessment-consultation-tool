// Actions. Done, target met, and improved are three different things.

export interface Count { met: number; of: number }
export interface Visit { met: number | null; of: number | null }
export interface Action { status?: string; baseline?: Count; [field: string]: unknown }
export interface Judgment { done: boolean; target: "unverified" | "inconclusive" | "met" | "missed"; next: string[] }

export function judge(action: Action, visit?: Visit | null): Judgment {
  const done = action.status === "completed";
  if (!visit) return { done, target: "unverified", next: [] };
  if (!visit.of || visit.met === null) return { done, target: "inconclusive", next: ["adjust", "continue"] };
  return { done, target: visit.met >= visit.of ? "met" : "missed", next: ["close", "adjust", "continue"] };
}
// A change needs a number from before as well as after.
export const canClaimChange = (action: Action, visit?: Visit | null): boolean => Boolean(action.baseline?.of && visit?.of);

export interface Task { text: string; original?: string; history?: { suggestion: string; decision: string }[]; [field: string]: unknown }
// A rejected or edited suggestion never overwrites what the person wrote.
export function decideSuggestion(task: Task, suggestion: string, decision: string): Task {
  const history = [...(task.history || []), { suggestion, decision }];
  return decision === "accept" ? { ...task, text: suggestion, original: task.original ?? task.text, history } : { ...task, history };
}

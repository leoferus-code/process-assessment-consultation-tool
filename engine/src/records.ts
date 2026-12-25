// The four building blocks, as records: project, collection with its forms, comparison, and finding with its action.
// Each has one written shape, checked on the way in. No field names a subject: what a "unit" or a "side" is comes from the project.
import { isDay } from "./answers.ts";
import { checkShape, Shapes } from "./shapes.ts";
import type { Problem, Shape } from "./shapes.ts";

const { text, words, whole, free, oneOf, list, group } = Shapes;
const groups = list(group({ "by!": words, "name!": words })); // for example a place, a course, a shift. The project decides.

export const DECISIONS = ["continue", "adjust", "stop", "close", "met", "missed", "inconclusive"];
export const ACTION_SOURCES = ["import", "library", "own", "agent"];
export const RECORDS: Record<string, Shape> = {
  // 1. Project
  project: group({ "id!": words, "name!": words, "template!": free }),
  // 2. Collection, and the forms in it
  collection: group({ "project!": words, "label!": words, round: whole, subject: text, event: text, scope: text, groups }),
  form: group({ "collection!": words, role: text, perspective: text, person: text, stage: text, scope: text }),
  request: group({ "item!": words, "type!": words, priority: text, issue: text, impact: text, "request!": words, owner: text }),
  // 3. Comparison. It keeps what was looked at, what was left out and why, so a result can always be explained.
  report: group({ "project!": words, "title!": words, "kind!": oneOf("comparison", "score", "team", "answers", "themes", "brief", "other"), "collections!": list(words), "result!": free }),
  // 4. Finding and action
  finding: group({ "project!": words, collection: text, item: text, "observation!": words, evidence: text, interpretation: text, limits: text, nextStep: text, "sources!": list(words) }),
  action: group({
    "project!": words, finding: text, "text!": words, "source!": oneOf(...ACTION_SOURCES), owner: text, due: text, status: oneOf("open", "in progress", "completed", "stopped"),
    baseline: group({ "met!": whole, "of!": whole }), target: text, window: text, reviewer: text,
  }),
  review: group({ "action!": words, "decision!": oneOf(...DECISIONS), "reason!": words, met: whole, of: whole, collection: text }),
};
export function checkRecord(kind: string, value: unknown): Problem[] {
  const shape = Object.hasOwn(RECORDS, kind) ? RECORDS[kind] : undefined;
  if (!shape) throw new Error(`Unknown kind of record "${kind}"`);
  const { unknown, broken } = checkShape(value, shape), out = [...unknown, ...broken];
  if (out.length) return out;
  const v = value as Record<string, unknown>, say = (at: string, message: string) => { out.push({ at, message }); };
  if (kind === "finding" && !(v.sources as string[]).length) say("sources", "This finding names no source, so it can't be used yet. Add where it comes from.");
  if (kind === "action" && v.due !== undefined && !isDay(v.due)) say("due", "The due date must be a real date, such as 2026-12-31.");
  const count = (kind === "action" ? v.baseline : kind === "review" && (v.met !== undefined || v.of !== undefined) ? v : undefined) as { met?: number; of?: number } | undefined;
  if (count && !(count.of! > 0 && count.met! >= 0 && count.met! <= count.of!)) say(kind === "action" ? "baseline" : "met", "A count needs both numbers, such as 3 of 4.");
  if (kind === "review" && ["met", "missed"].includes(v.decision as string) && !count) say("decision", `"${v.decision}" needs a count, such as 3 of 4. Without one, choose "inconclusive".`);
  return out;
}

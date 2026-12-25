// Conditions: the "when" part of a rule. An unknown condition stops with an error. It is never skipped quietly.
import type { Answer, Item, Test, When } from "./types.ts";

export interface Context { item: Item; answers: Record<string, Answer | null | undefined>; gap: number | null }

const asNumber = (v: unknown): number | null => (typeof v === "number" ? v : v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));

export function matches(test: Test, raw: unknown): boolean {
  return Object.entries(test).every(([op, want]) => {
    const n = asNumber(raw);
    switch (op) {
      case "not": return String(raw) !== String(want);
      case "eq": return raw !== null && raw !== undefined && String(raw) === String(want);
      case "in": return raw !== null && raw !== undefined && (want as Answer[]).map(String).includes(String(raw));
      case "gte": return n !== null && n >= (want as number);
      case "lte": return n !== null && n <= (want as number);
      case "gt": return n !== null && n > (want as number);
      case "lt": return n !== null && n < (want as number);
      default: throw new Error(`Unknown test "${op}"`);
    }
  });
}

export function holds(when: When, context: Context): boolean {
  return Object.entries(when).every(([key, value]) => {
    const answers = Object.values(context.answers);
    switch (key) {
      case "all": return (value as When[]).every(w => holds(w, context));
      case "any": return (value as When[]).some(w => holds(w, context));
      case "item": return Object.entries(value as Record<string, unknown>).every(([field, want]) => context.item[field] === want);
      case "anyPerspective": return answers.some(a => matches((value as { answer: Test }).answer, a));
      case "allPerspectives": return answers.length > 0 && answers.every(a => matches((value as { answer: Test }).answer, a));
      case "gap": return context.gap !== null && matches(value as Test, Math.abs(context.gap));
      default: throw new Error(`Unknown condition "${key}"`);
    }
  });
}

// Says a condition in words, so a reason can always be read aloud.
export function describe(when: When): string {
  const list = (v: Answer[]) => v.join(" or ");
  const answer = (t: Test) => t.eq !== undefined ? `${t.eq}` : t.in ? list(t.in) : t.lte !== undefined ? `${t.lte} or below` : t.gte !== undefined ? `${t.gte} or above` : "a matching value";
  return Object.entries(when).map(([key, value]) => {
    switch (key) {
      case "all": return (value as When[]).map(describe).join(", ");
      case "any": return (value as When[]).map(describe).join(", or ");
      case "item": return Object.keys(value as object).map(k => (k === "critical" ? "a very important question" : k === "mustHave" ? "a must-have" : `${k} question`)).join(", ");
      case "anyPerspective": return `at least one side answered ${answer((value as { answer: Test }).answer)}`;
      case "allPerspectives": return `every side answered ${answer((value as { answer: Test }).answer)}`;
      case "gap": return `the two ratings are ${answer(value as Test)} points apart`;
      default: return key;
    }
  }).join(", ");
}

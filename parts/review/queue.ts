// What needs a person, in order, and why. Other parts say what they have. This one puts it in one list.
import { checkShape, Shapes } from "../../engine/src/index.ts";
import type { Problem } from "../../engine/src/index.ts";

// From the most to the least urgent. A project can put them in another order: modules > review > settings.
export const REASONS = ["urgent", "asked-for-help", "late", "goal-missed", "check-due", "decide", "talk", "release", "no-source", "draft", "due-soon", "not-sent"] as const;
export type Reason = (typeof REASONS)[number];
export interface Waiting { about: string; title: string; reason: Reason; since?: string; due?: string; opens: string } // about: what it is, so two reasons for one thing make one line. since: when it began to wait. due: the day something has to be done. opens: the page to go to.
export interface Line { about: string; title: string; reasons: Reason[]; since: string | null; due: string | null; opens: string }
export interface ReviewSettings { order?: Reason[] }

const { oneOf, list, group } = Shapes, SETTINGS = group({ order: list(oneOf(...REASONS)) });
export function settings(value: unknown): Problem[] {
  if (value === undefined || value === null) return [];
  const { unknown, broken } = checkShape(value, SETTINGS), out = [...unknown, ...broken];
  if (!out.length) { const order = (value as ReviewSettings).order ?? []; if (new Set(order).size !== order.length) out.push({ at: "order", message: "Each reason can be in the order once." }); }
  return out;
}
// The most urgent reason decides the place, then who has waited longest. Every reason stays visible.
export function queue(all: Waiting[], order: Reason[] = []): Line[] {
  const ranks = [...order.filter(r => REASONS.includes(r)), ...REASONS.filter(r => !order.includes(r))], rank = (r: Reason) => { const n = ranks.indexOf(r); return n < 0 ? ranks.length : n; }, lines = new Map<string, Waiting[]>();
  const from = (x: { since?: string | null; due?: string | null }) => x.since ?? x.due ?? "9999";
  for (const w of all) lines.set(w.about, [...(lines.get(w.about) ?? []), w]);
  return [...lines.entries()].map(([about, list]): Line => {
    const sorted = [...list].sort((a, b) => rank(a.reason) - rank(b.reason) || (from(a) < from(b) ? -1 : 1)), first = sorted[0]!;
    return { about, title: first.title, reasons: [...new Set(sorted.map(w => w.reason))], since: first.since ?? null, due: first.due ?? null, opens: first.opens };
  }).sort((a, b) => rank(a.reasons[0]!) - rank(b.reasons[0]!) || (from(a) < from(b) ? -1 : from(a) > from(b) ? 1 : a.about < b.about ? -1 : 1));
}

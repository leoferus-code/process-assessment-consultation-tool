// One round next to another, and one group next to another.
import { questionsNow } from "./asking.ts";
import type { Setting } from "./asking.ts";
import type { Breakdown } from "./totals.ts";
import { pointsOf, scaleOf } from "./template.ts";
import type { Answer, Answers, Template } from "./types.ts";
import { answeredHow } from "./versions.ts";

// When a scale changed, a person writes down what each old choice means on the new scale. Without that, PACT doesn't compare.
export interface ScaleMap { id: string; fromVersion: string; fromScale: string; toScale: string; values: Record<string, Answer | null>; explain: string }
export interface Compared { id: string; before: number | null; after: number | null; change: number | null; how: "same" | "mapped" | "not-compared"; why: string | null }
export const WHY_NOT = {
  "one-round": "Only one of the rounds asks this question.",
  "no-map": "The way this question is answered changed, and there is no complete list of how each old choice fits the new ones.",
  "no-points": "This question has no points to compare.",
};

// The last number of a version never changes what an answer means.
const sameMeaning = (a: string, b: string) => a.split(".").slice(0, 2).join() === b.split(".").slice(0, 2).join();
// The map must be about exactly the choices the old round had.
const fits = (m: ScaleMap, from: import("./types.ts").Scale) => { const keys = new Set(Object.keys(m.values)), all = new Set(from.options.map(o => String(o.value))); return [...keys].every(k => all.has(k)) && from.options.every(o => o.points === undefined || keys.has(String(o.value))); };
function mapFor(before: Template, after: Template, id: string): ScaleMap | null {
  const from = scaleOf(before, before.items!.find(i => i.id === id)!), to = scaleOf(after, after.items!.find(i => i.id === id)!);
  return (from && to && ((after.scaleMaps as ScaleMap[] | undefined) || []).find(m => sameMeaning(m.fromVersion, before.version) && m.fromScale === from.id && m.toScale === to.id && fits(m, from))) || null;
}
// "before" and "after" are one person's or one place's answers. The numbers are on the newest scale.
export function changeBetween(before: { kit: Template; answers: Answers; setting?: Setting }, after: { kit: Template; answers: Answers; setting?: Setting }): Compared[] {
  const old = new Set((before.kit.items || []).map(i => i.id)), now = new Set((after.kit.items || []).map(i => i.id));
  const askedThen = new Set(questionsNow(before.kit, before.setting || {}, before.answers).map(i => i.id)), askedNow = new Set(questionsNow(after.kit, after.setting || {}, after.answers).map(i => i.id));
  return [...new Set([...now, ...old])].map((id): Compared => {
    const none = (why: string): Compared => ({ id, before: null, after: null, change: null, how: "not-compared", why });
    if (!old.has(id) || !now.has(id)) return none(WHY_NOT["one-round"]);
    const item = after.kit.items!.find(i => i.id === id)!, same = answeredHow(before.kit, before.kit.items!.find(i => i.id === id)!) === answeredHow(after.kit, item), map = same ? null : mapFor(before.kit, after.kit, id);
    if (!scaleOf(after.kit, item)?.options.some(o => o.points !== undefined)) return none(WHY_NOT["no-points"]);
    if (!same && !map) return none(WHY_NOT["no-map"]);
    const was = askedThen.has(id) ? before.answers[id] ?? null : null, is = askedNow.has(id) ? after.answers[id] ?? null : null, moved = was === null ? null : map ? map.values[String(was)] ?? null : was;
    const a = moved === null ? null : pointsOf(after.kit, item, moved), b = is === null ? null : pointsOf(after.kit, item, is);
    return { id, before: a, after: b, change: a === null || b === null ? null : b - a, how: same ? "same" : "mapped", why: null };
  });
}

// Two groups, from totals that are already safe to show. A hidden group stays hidden here too.
export function compareGroups(totals: Breakdown, by: string, one: string, other: string): { shown: false } | { shown: true; one: { name: string; count: number; average: number }; other: { name: string; count: number; average: number }; gap: number } {
  const split = totals.splits.find(s => s.by === by), find = (name: string) => split?.groups.find(g => g.name === name), a = find(one), b = find(other);
  return split?.shown && a && b && "average" in a && "average" in b ? { shown: true, one: a, other: b, gap: a.average - b.average } : { shown: false };
}

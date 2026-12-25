// Several observers of one person. Each one stays apart. An average is there to look at, and always says how many observers it holds and how far apart they were.
// Nothing here says which observer is right.
import { compare } from "./compare.ts";
import { byUrgency } from "./priority.ts";
import type { Comparison } from "./compare.ts";
import type { Ranked } from "./priority.ts";
import { orderOf, pointsOf, ruleOf, scaleOf } from "./template.ts";
import type { Collection, Item, Submission, Template } from "./types.ts";

export const OBSERVER_MINIMUM = 5; // people rated by the same observers, before anything is called a pattern
export const observerMinimum = (kit: Template): number => Math.max(2, (kit.comparison?.observers as { minPeople?: number } | undefined)?.minPeople ?? OBSERVER_MINIMUM);
const whoOf = (s: Submission, n: number): string => String(s.who ?? s.id ?? n + 1);
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const FINE = 1e-9;

export function observersIn(kit: Template, collection: Collection): { who: string; form: Submission }[] {
  const side = kit.comparison?.direction.minus;
  return (collection.submissions || []).filter(s => s.perspective === side).map((form, n) => ({ who: whoOf(form, n), form }));
}

export interface Averaged { id: string; item: Item; own: number | null; observers: number; average: number | null; lowest: number | null; highest: number | null; apart: number | null; gap: number | null; finding: string | null }
export interface Several {
  observers: { who: string; result: Comparison }[]; included: string[]; average: Averaged[];
  ranked: (Ranked & { seenBy: string[] })[]; // the most urgent reason from any one observer. An average never softens a critical answer.
}
export function compareSeveral(kit: Template, collection: Collection, include?: string[]): Several {
  const direction = kit.comparison?.direction, order = orderOf(kit);
  if (!direction || !order) throw new Error("This template does not compare perspectives");
  const own = (collection.submissions || []).filter(s => s.perspective === direction.value), all = observersIn(kit, collection), chosen = include ? all.filter(o => include.includes(o.who)) : all;
  const observers = chosen.map(o => ({ who: o.who, result: compare(kit, { ...collection, submissions: [o.form, ...own] }) })), levels = ruleOf(kit, "gap", r => r.between === "perspectives")?.levels || [];
  const items = new Map(observers.flatMap(o => o.result.rows.map(r => [r.id, r.item] as const)));
  const average = [...items.values()].map((item): Averaged => {
    const rows = observers.map(o => o.result.rows.find(r => r.id === item.id)), points = rows.map(r => r?.points[direction.minus]).filter(n => typeof n === "number"), mine = rows.map(r => r?.points[direction.value]).find(n => typeof n === "number") ?? null;
    if (!points.length) return { id: item.id, item, own: mine, observers: 0, average: null, lowest: null, highest: null, apart: null, gap: null, finding: null };
    const lowest = Math.min(...points), highest = Math.max(...points), value = mean(points), gap = mine === null ? null : mine - value;
    return { id: item.id, item, own: mine, observers: points.length, average: value, lowest, highest, apart: highest - lowest, gap, finding: gap === null ? null : [...levels].sort((a, b) => b.gap - a.gap).find(l => Math.abs(gap) + FINE >= l.gap)?.finding ?? null };
  });
  const best = new Map<string, Ranked & { seenBy: string[] }>();
  for (const { who, result } of observers) for (const r of result.ranked) {
    const was = best.get(r.id);
    if (!was || byUrgency(order)(r, was) < 0) best.set(r.id, { ...r, seenBy: [...(was?.seenBy || []), who] }); else was.seenBy.push(who);
  }
  return { observers, included: chosen.map(o => o.who), average, ranked: [...best.values()].sort(byUrgency(order)) };
}

// ---------- Between observers ----------
// Only people who rated the same person, in the same event and round, are compared. One collection is one such event.
export interface Seen { collection: string; subject: string; round?: number; ratings: { who: string; points: Record<string, number | null> }[] }
export function seenIn(kit: Template, collection: Collection, about: { subject: string; round?: number }): Seen {
  const sent = observersIn(kit, collection).filter(o => ["submitted", "locked", "released"].includes(o.form.state));
  return { collection: collection.id, subject: about.subject, ...(about.round === undefined ? {} : { round: about.round }), ratings: sent.map(o => {
    const rows = compare(kit, { ...collection, submissions: [o.form] }).rows;
    return { who: o.who, points: Object.fromEntries(rows.map(r => [r.id, r.points[kit.comparison!.direction.minus] ?? null])) };
  }) };
}
export interface Between {
  minimum: number; included: string[]; people: number;
  questions: { id: string; times: number; people: number; apart: number; widest: number; often: boolean | null }[]; // apart: the average distance, in points. often: null means too early to say
  observers: { who: string; people: number; lean: "higher" | "lower" | "neither" | null; difference: number | null }[]; // difference: share of the scale, from -1 to 1
  rounds: { round: number; people: number; apart: number }[]; trend: "growing" | "shrinking" | "steady" | null; // apart: share of the scale
}
const LEAN = 0.15, WIDE = 0.25, MOVE = 0.05; // shares of the answer scale

export function betweenObservers(kit: Template, seen: Seen[], include?: string[]): Between {
  const minimum = observerMinimum(kit), items = (kit.items || []).filter(i => scaleOf(kit, i)?.options.some(o => o.points !== undefined));
  const width = new Map(items.map(i => { const p = scaleOf(kit, i)!.options.flatMap(o => { const n = pointsOf(kit, i, o.value); return n === null ? [] : [n]; }); return [i.id, Math.max(...p) - Math.min(...p) || 1]; }));
  const events = seen.map(e => ({ ...e, ratings: e.ratings.filter(r => !include || include.includes(r.who)) })).filter(e => e.ratings.length > 1);
  type One = { item: string; subject: string; round: number | undefined; apart: number; points: { who: string; n: number }[] };
  const ones: One[] = events.flatMap(e => items.flatMap((i): One[] => {
    const points = e.ratings.flatMap(r => (typeof r.points[i.id] === "number" ? [{ who: r.who, n: r.points[i.id]! }] : []));
    return points.length < 2 ? [] : [{ item: i.id, subject: e.subject, round: e.round, points, apart: Math.max(...points.map(p => p.n)) - Math.min(...points.map(p => p.n)) }];
  }));
  const subjects = (l: { subject: string }[]) => new Set(l.map(x => x.subject)).size, share = (o: One) => o.apart / width.get(o.item)!;
  const questions = items.flatMap(i => {
    const l = ones.filter(o => o.item === i.id);
    if (!l.length) return [];
    const people = subjects(l), wide = [...new Set(l.map(o => o.subject))].filter(p => mean(l.filter(o => o.subject === p).map(share)) + FINE >= WIDE).length; // each person by their average, so one odd round marks nobody
    return [{ id: i.id, times: l.length, people, apart: mean(l.map(o => o.apart)), widest: Math.max(...l.map(o => o.apart)), often: people < minimum ? null : wide * 2 >= people }];
  }).sort((a, b) => b.apart - a.apart || b.widest - a.widest);
  const names = [...new Set(events.flatMap(e => e.ratings.map(r => r.who)))];
  const observers = names.map(who => {
    // One number for each person rated, so someone seen many times doesn't count more.
    const each = new Map<string, number[]>();
    for (const o of ones) { const mine = o.points.find(p => p.who === who), rest = o.points.filter(p => p.who !== who); if (mine && rest.length) each.set(o.subject, [...(each.get(o.subject) || []), (mine.n - mean(rest.map(p => p.n))) / width.get(o.item)!]); }
    const list = [...each.values()].map(mean);
    if (list.length < minimum) return { who, people: list.length, lean: null, difference: null };
    const difference = mean(list), sameWay = list.filter(n => n * difference > 0).length * 3 >= list.length * 2;
    return { who, people: list.length, difference, lean: Math.abs(difference) + FINE >= LEAN && sameWay ? (difference > 0 ? "higher" as const : "lower" as const) : "neither" as const };
  });
  const rounds = [...new Set(ones.flatMap(o => (o.round === undefined ? [] : [o.round])))].sort((a, b) => a - b).map(round => { const l = ones.filter(o => o.round === round); return { round, people: subjects(l), apart: mean(l.map(share)) }; });
  const enough = rounds.filter(r => r.people >= minimum), first = enough[0], last = enough.at(-1), change = first && last && first !== last ? last.apart - first.apart : null;
  return { minimum, included: names, people: subjects(ones), questions, observers, rounds, trend: change === null ? null : Math.abs(change) < MOVE ? "steady" : change > 0 ? "growing" : "shrinking" };
}

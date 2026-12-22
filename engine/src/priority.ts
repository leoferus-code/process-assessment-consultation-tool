// The one priority order (decision D22). Every list and every page uses it, so the lead item can never differ between them.
import { holds, describe } from "./conditions.ts";
import type { Item, Numbers, Order, When } from "./types.ts";

export interface Ranked { id: string; item: Item; index: number; answers: Numbers; gap: number | null; tier: number; reasons: { tier: number; why: string }[] }

// The default. A template can carry its own "tier" rule, which replaces it.
export function defaultOrder(referencePerspective: string): Order {
  const critical: When = { item: { critical: true } };
  return {
    tiers: [
      { tier: 1, when: { all: [critical, { anyPerspective: { answer: { eq: 1 } } }] } },
      { tier: 2, when: { all: [critical, { anyPerspective: { answer: { eq: 2 } } }] } },
      { tier: 3, when: { gap: { in: [3, 2] } } },
      { tier: 4, when: { allPerspectives: { answer: { lte: 2 } } } },
      { tier: 5, when: { gap: { eq: 1 } } },
    ],
    ties: [
      { field: "gap", order: "desc" },
      { field: `answer.${referencePerspective}`, order: "asc" },
      { field: "order", order: "asc" },
    ],
  };
}

// Returns every item that has a reason, most urgent first, with ALL its reasons.
export function priority(items: Item[], ratings: Record<string, Numbers>, order: Order): Ranked[] {
  const ranked: Ranked[] = [];
  items.forEach((item, index) => {
    const answers = ratings[item.id] || {};
    const numbers = Object.values(answers).filter(n => n !== null);
    // A gap needs exactly two numbers. With one missing there is no gap, never a zero.
    const gap = numbers.length === 2 ? Math.abs(numbers[0]! - numbers[1]!) : null;
    const reasons = order.tiers.filter(t => holds(t.when, { item, answers, gap })).map(t => ({ tier: t.tier, why: t.label || describe(t.when) }));
    if (reasons.length) ranked.push({ id: item.id, item, index, answers, gap, tier: Math.min(...reasons.map(r => r.tier)), reasons });
  });
  return ranked.sort(byUrgency(order));
}

export function byUrgency(order: Order): (a: Ranked, b: Ranked) => number {
  const read = (entry: Ranked, field: string): number | null => {
    if (field === "gap") return entry.gap;
    if (field === "order") return entry.item.order ?? entry.index;
    if (field.startsWith("answer.")) return entry.answers[field.slice(7)] ?? null;
    throw new Error(`Unknown tie-break "${field}"`);
  };
  return (a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    for (const { field, order: way } of order.ties) {
      const x = read(a, field), y = read(b, field);
      if (x === y) continue;
      if (x === null) return 1; // no value goes last
      if (y === null) return -1;
      return way === "desc" ? y - x : x - y;
    }
    return a.index - b.index;
  };
}

// Group privacy. These are safeguards, not settings: a template can ask for a larger group, never a smaller one.
import type { Template } from "./types.ts";

export const PRIVACY_FLOOR = 2;
export const groupMinimum = (kit: Template): number => Math.max(PRIVACY_FLOOR, kit.privacy?.minGroup || 0);

export interface Group { id: string; label: string; count: number; [value: string]: unknown }
export type ShownGroup = (Group & { hidden: false }) | { id: string; label: string; hidden: true };

// Hides each group below the minimum, and then as many more as it takes that nobody can
// work out a hidden group by subtracting the visible ones from the total.
export function suppress(groups: Group[], minimum?: number): { minimum: number; groups: ShownGroup[]; total: number | null } {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0);
  const hidden = new Set(groups.filter(g => g.count > 0 && g.count < floor));
  const hiddenCount = () => [...hidden].reduce((sum, g) => sum + g.count, 0);
  while (hidden.size && hiddenCount() < floor) {
    const next = groups.filter(g => g.count > 0 && !hidden.has(g)).sort((a, b) => a.count - b.count)[0];
    if (!next) break;
    hidden.add(next);
  }
  const total = groups.reduce((sum, g) => sum + g.count, 0);
  return {
    minimum: floor,
    // Nothing but the name survives on a hidden group: no count, no values.
    groups: groups.map((g): ShownGroup => hidden.has(g) ? { id: g.id, label: g.label, hidden: true } : { ...g, hidden: false }),
    total: total > 0 && total < floor ? null : total,
  };
}

// A filter can expose someone two ways: by leaving too few people in view, or too few out of it.
export function filterIsSafe(everyone: number, selected: number, minimum?: number): boolean {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0), left = everyone - selected;
  return (selected === 0 || selected >= floor) && (left === 0 || left >= floor);
}

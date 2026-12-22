// Analysis briefs: one set of numbers, different decisions.
import { matches } from "./conditions.ts";
import { percent } from "./scores.ts";
import type { FlagRule, GapRule, Rule } from "./types.ts";

export interface Area { id: string; label: string; score: number; validResponses: number | null; [field: string]: unknown }
export interface GroupScore { id: string; label: string; score: number; count?: number; [field: string]: unknown }
export interface Figures { areas: Area[]; groups: GroupScore[]; checks: Record<string, boolean> }

export function runBrief(brief: { rules?: Rule[] }, figures: Figures) {
  return (brief.rules || []).map(rule => {
    if (rule.kind === "flag" && rule.scope === "section") return areasFor(rule, figures);
    if (rule.kind === "gap" && rule.between === "groups") return groupsFor(rule, figures);
    throw new Error(`No way to run a "${rule.kind}" rule in a brief`);
  });
}
function areasFor(rule: FlagRule, figures: Figures) {
  const tests = rule.when?.all || [], scoreTest = tests.find(p => p.score)?.score, countTest = tests.find(p => p.validResponses)?.validResponses;
  if (!scoreTest || !countTest) throw new Error(`The rule "${rule.id}" needs a score and a number of answers`);
  return { rule, kind: "areas" as const, scoreTest, countTest, areas: figures.areas.map(a => ({
    ...a, status: !matches(scoreTest, a.score) ? "clear" : a.validResponses === null ? "count-missing" : matches(countTest, a.validResponses) ? "flagged" : "too-few",
  })) };
}
function groupsFor(rule: GapRule, figures: Figures) {
  const sorted = [...figures.groups].sort((a, b) => b.score - a.score), high = sorted[0], low = sorted.at(-1);
  if (!high || !low) throw new Error(`The rule "${rule.id}" has no groups to compare`);
  const gap = high.score - low.score, level = [...rule.levels].sort((a, b) => b.gap - a.gap).find(l => gap >= l.gap) || null;
  const unchecked = (rule.checkFirst || []).filter(c => figures.checks[c] !== true);
  return { rule, kind: "groups" as const, gap, high, low, level, unchecked, status: !level ? "clear" : unchecked.length ? "check-first" : "flagged" };
}

// A change needs a baseline, dates and a unit. Until then it is not shown as a number.
export function changeCard(change?: Record<string, unknown> | null): { available: boolean; missing: string[] } {
  const missing = ["baseline", "from", "to", "unit"].filter(k => !change?.[k]);
  return { available: !missing.length, missing };
}
// "6 of 10" then "8 of 10". Never called a trend, never given a cause.
export function sampleChange(before: string, after: string) {
  const read = (t: string) => { const m = String(t).match(/^(\d+) of ([1-9]\d*)$/); if (!m) throw new Error(`"${t}" is not a count such as "6 of 10"`); return { of: Number(m[2]), share: percent(Number(m[1]), Number(m[2]))! }; };
  const a = read(before), b = read(after);
  return { from: a.share, to: b.share, points: Math.round(b.share - a.share), small: a.of < 30 || b.of < 30 };
}

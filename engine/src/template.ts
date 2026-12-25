// Reading a template. Checking that it is sound is in check.ts.
import { matches, holds } from "./conditions.ts";
import { defaultOrder } from "./priority.ts";
import type { Answer, BandRule, Item, Order, RequireRule, Rule, Scale, Template } from "./types.ts";

export function ruleOf<K extends Rule["kind"]>(kit: Template, kind: K, test: (rule: Extract<Rule, { kind: K }>) => boolean = () => true): Extract<Rule, { kind: K }> | undefined {
  return (kit.rules || []).find((r): r is Extract<Rule, { kind: K }> => r.kind === kind && r.enabled !== false && test(r as Extract<Rule, { kind: K }>));
}
export const orderOf = (kit: Template): Order | null => ruleOf(kit, "tier") || (kit.comparison ? defaultOrder(kit.comparison.direction.minus) : null);

// The first level about a very important question. Whatever an owner puts on top of the list, this is what "needs a review right away" means.
const aboutCritical = (w: import("./types.ts").When): boolean => w.item?.critical === true || [...(w.all || []), ...(w.any || [])].some(aboutCritical);
export const urgentTier = (kit: Template): number | null => { const t = orderOf(kit)?.tiers.filter(x => aboutCritical(x.when)).sort((a, b) => a.tier - b.tier)[0]; return t?.tier ?? null; };

export function pointsOf(kit: Template, item: Item, value: Answer): number | null {
  const option = scaleOf(kit, item)?.options.find(o => o.value === value);
  return option && option.points !== undefined && !option.missing ? option.points : null;
}

// What an answer still needs, from the template's "require" rule, such as evidence or a justification.
export function needsFor(kit: Template, item: Item, perspectiveId: string, value: Answer | null): { perspective: string; need: string; required: boolean }[] {
  if (value === null) return [];
  return (kit.rules || []).filter((r): r is RequireRule => r.kind === "require" && r.enabled !== false && (!r.appliesTo || r.appliesTo.includes(perspectiveId)))
    .flatMap(r => r.cases.filter(c => matches(c.when.answer, value)))
    .map(c => ({ perspective: perspectiveId, need: c.then.need, required: !c.then.optional || Boolean(c.then.requiredWhen && holds(c.then.requiredWhen, { item, answers: {}, gap: null })) }));
}

// The questions a person sees. A stage can hide questions or use other wording.
export function questionsFor(kit: Template, { stage, scope, perspective }: { stage?: string; scope?: string; perspective?: string } = {}): Item[] {
  return (kit.items || [])
    .filter(i => !(stage && i.hiddenAt?.includes(stage)) && (!i.scopes || !scope || i.scopes.includes(scope)) && (!i.perspectives || !perspective || i.perspectives.includes(perspective)))
    .map(i => ({ ...i, text: (stage && i.textAt?.[stage]) || i.text }));
}
export function scaleOf(kit: Template, item: Item): Scale | null {
  if (["text", "number", "date"].includes(item.type ?? "")) return null;
  const scales = kit.scales || [];
  return scales.find(s => s.id === item.scale) || (item.scale === undefined ? scales.find(s => s.default) : null) || null;
}

export const levelRule = (kit: Template): BandRule | undefined => ruleOf(kit, "band", r => (r.appliesTo || []).includes("overall"));

// The unrounded score decides the level. The first level listed is the best one.
// Computers keep some fractions a hair too low, so a true 80 can arrive as 79.99999999999999. The tiny allowance puts it right.
const HAIR = 1e-9;
export function levelOf(rule: BandRule | null | undefined, score: number | null): string | null {
  if (score === null || !rule) return null;
  const level = rule.bands.find(b => (b.from !== undefined ? score >= b.from - HAIR : score < (b.below ?? -Infinity)));
  if (!level) throw new Error(`The rule "${rule.id}" has no level for a score of ${score}`);
  return level.band;
}

// Scores, for projects that have weights and score levels.
import { matches, holds } from "./conditions.ts";
import { questionsNow } from "./asking.ts";
import { levelOf, levelRule, ruleOf, scaleOf } from "./template.ts";
import type { Answers, CapRule, Item, Option, Response, Scale, Template } from "./types.ts";

export interface Measured { id: string; name: string; score: number | null; level: string | null; weight?: number }
export interface Fix { id: string; mustHave: boolean; order: number; pointsLost: number; text: string }
export interface Reason { rule: string; explain?: string; because: string[]; changed: boolean }
export interface Score {
  complete: boolean; missing: string[]; questions: number; overall: number | null; level: string | null;
  sections: Measured[]; teams: Measured[]; meters: Measured[]; reasons: Reason[]; fixes: Fix[];
}

export const percent = (got: number, max: number): number | null => (max ? (100 * got) / max : null);
export const topPoints = (scale: Scale): number => Math.max(...scale.options.map(o => o.points ?? 0));
const total = <T>(list: T[], of: (entry: T) => number): number => list.reduce((n, x) => n + of(x), 0);

export function scaleFor(kit: Template, item: Item): Scale {
  const scale = scaleOf(kit, item);
  if (!scale) throw new Error(`Question ${item.id} has no answer scale, so it can't be scored`);
  return scale;
}

export const canScore = (kit: Template, item: Item): boolean => item.scored !== false && item.type !== "many" && Boolean(scaleOf(kit, item)?.options.some(o => o.points !== undefined));

export function scoreOne(kit: Template, answers: Answers, stage?: string): Score {
  const rule = levelRule(kit), items = questionsNow(kit, stage ? { stage } : {}, answers);
  // Only questions with points are scored. A comment, a number or a date never blocks a score.
  const chosen = (i: Item): Option | undefined => scaleOf(kit, i)?.options.find(o => o.value === answers[i.id]);
  const empty = (i: Item) => answers[i.id] === undefined || answers[i.id] === null;
  // An answer that is not on the scale counts as missing. It never becomes a zero.
  const missing = items.filter(i => canScore(kit, i) && (empty(i) ? !i.optional : !chosen(i))).map(i => i.id);
  if (!rule || missing.length) return { complete: false, missing, questions: items.length, overall: null, level: null, sections: [], teams: [], meters: [], reasons: [], fixes: [] };
  // A choice with no points, such as "not applicable", leaves the question out. A choice worth 0 points counts as 0.
  const counted = items.filter(i => canScore(kit, i) && chosen(i)?.points !== undefined);
  const points = (i: Item) => chosen(i)?.points ?? 0, top = (i: Item) => topPoints(scaleFor(kit, i));
  const measured = (list: Item[], about: { id: string; name: string; weight?: number }): Measured => {
    const score = percent(total(list, points), total(list, top));
    return { ...about, score, level: levelOf(rule, score) };
  };
  const has = (m: Measured) => m.score !== null;
  const sections = (kit.sections || []).map(s => measured(counted.filter(i => i.section === s.id), { id: s.id, name: s.name, weight: s.weight })).filter(has);
  const teams = (kit.organization?.teams || []).map(t => measured(counted.filter(i => i.team === t.id), { id: t.id, name: t.label })).filter(has);
  // A meter is a score for a few chosen questions, such as one thing the project cares about most. It never changes the total.
  const meters = (kit.measures || []).filter(m => m.items).map(m => measured(counted.filter(i => m.items!.includes(i.id)), { id: m.id, name: m.label ?? m.id })).filter(has);
  const weights = total(sections, s => s.weight ?? 0);
  if (!weights) return { complete: true, missing, questions: items.length, overall: null, level: null, sections, teams, meters, reasons: [], fixes: [] };
  const overall = total(sections, s => s.score! * (s.weight ?? 0)) / weights;

  let level = levelOf(rule, overall)!;
  const order = rule.bands.map(b => b.band), reasons: Reason[] = [];
  for (const cap of (kit.rules || []).filter((r): r is CapRule => r.kind === "cap" && r.enabled !== false)) {
    const { item, answer, measure, band } = cap.when.any;
    let hits: string[];
    if (measure) {
      const list = measure === "team" ? teams : measure === "section" ? sections : null;
      if (!list) throw new Error(`The rule "${cap.id}" looks at "${measure}", which PACT can't check`);
      hits = list.filter(m => m.level === band).map(m => m.name);
    } else hits = counted.filter(i => holds({ item }, { item: i, answers: {}, gap: null }) && matches(answer || {}, answers[i.id])).map(i => i.id);
    if (!hits.length) continue;
    const changed = order.indexOf(level) < order.indexOf(cap.then.bestBand);
    reasons.push({ rule: cap.id, explain: cap.explain, because: hits, changed });
    if (changed) level = cap.then.bestBand;
  }
  return { complete: true, missing, questions: items.length, overall, level, sections, teams, meters, reasons, fixes: fixesFor(kit, counted, answers, stage) };

  function fixesFor(kit: Template, items: Item[], answers: Answers, stage?: string): Fix[] {
    const sort = ruleOf(kit, "sort", r => r.target === "fixes");
    if (!sort) return [];
    const list = items.filter(i => matches(sort.where.answer, answers[i.id])).map((i): Fix => {
      const weight = (kit.sections || []).find(s => s.id === i.section)?.weight ?? 0, size = items.filter(x => x.section === i.section).length;
      const prefix = (kit.content || []).find(c => c.type === "fix-prefix" && c.forAnswer === answers[i.id]);
      return { id: i.id, mustHave: i.mustHave === true, order: i.order ?? items.indexOf(i), pointsLost: (weight / size) * (1 - points(i) / top(i)), text: `${prefix ? prefix.text + " " : ""}${(stage && i.fixAt?.[stage]) || i.fix}` };
    });
    const read = (f: Fix, field: string) => Number(f[field as keyof Fix]);
    return list.sort((a, b) => {
      for (const k of sort.keys) {
        const applies = (f: Fix) => Object.entries(k.onlyWhen || {}).every(([field, v]) => f[field as keyof Fix] === v);
        if (!applies(a) || !applies(b)) continue;
        const d = k.order === "asc" ? read(a, k.field) - read(b, k.field) : read(b, k.field) - read(a, k.field); // "desc" and "true-first"
        if (Math.abs(d) > 1e-9) return d;
      }
      return 0;
    });
  }
}

// Which submission counts as the official one, from the template's "select" rule.
export function officialOf<R extends Response>(kit: Template, responses: R[]): R | null {
  const rule = ruleOf(kit, "select");
  const from = rule ? responses.filter(r => r.role === rule.from.role) : [];
  return from.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] || null;
}

// Someone who answers again replaces their own earlier answers.
export const latestOf = <R extends Response>(responses: R[]): R[] => responses.filter(r => !r.person || !responses.some(x => x.person === r.person && x.date > r.date));

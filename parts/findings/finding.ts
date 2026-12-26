// A finding that explains itself: what was seen, how many people answered, which rule found it, which source it rests on, what is only a guess, and what is missing.
// PACT's own findings come from results the engine already worked out. Nothing here calculates a score, and nothing here decides who may see it.
import { groupMinimum, percent, ruleOf, runBrief, scaleOf, urgentTier } from "../../engine/src/index.ts";
import type { Answers, BandRule, Comparison, Figures, FlagRule, GapRule, Rule, Score, Template } from "../../engine/src/index.ts";

export type About = "performance" | "agreement" | "coverage" | "words"; // how good something is, and how far two views are apart, are never one finding
export type Missing = "count" | "more-answers" | "other-side" | "source" | "check-groups" | "too-few-to-show";
export type State = "found" | "too-little" | "check-first"; // only "found" says something is so
export type Urgency = "urgent" | "important" | "small" | "note"; // from the order of the project. "note" is good to know, and asks for nothing
export interface Cite { source?: string; where?: string; rule?: string } // source: an id in the project's list. where: for example a section. rule: a rule of the project
export interface Advice { text: string; by: "pact" | "person" | "ai"; cites: Cite[] }
export interface Evidence {
  // name: the short name of the question, when it has one. said: the official answer, in the words of the scale
  item?: string; question?: string; name?: string; section?: string; groups?: { name: string; value: number; count?: number }[];
  value?: number; unit?: "percent" | "points" | "rating"; met?: number; said?: string; // the number itself, and for a share the count behind it
  answered: number | null; needs?: number; // null: nobody knows how many. That is never the same as zero.
  sides?: { side: string; answer: string | number | null; says: string | null }[] /* says: the words of an answer that isn't a number, such as "not observed" */; gap?: number | null;
}
export interface Finding {
  id: string; about: About; state: State; urgency: Urgency; finding: string; // finding: the project's own word for it, from the rule
  observation?: string; evidence?: Evidence; rule?: { id: string; explain: string; short: string }; version: string; // version: the project's rules and questions this was found with
  collection?: string; cites: Cite[]; guesses: string[]; missing: Missing[]; next?: Advice; by: "pact" | "person" | "ai";
}
type Where = { collection?: string };
// "short" is the rule in one sentence. The project's own text stays beside it.
const explain = (r: { id: string; explain?: string }, short: string) => ({ id: r.id, explain: r.explain ?? "", short }), key = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" > ");
const about = (kit: Template, item: string) => { const i = kit.items?.find(x => x.id === item), name = (i?.title as string | undefined)?.trim(); return { item, question: i?.text ?? item, ...(name ? { name } : {}) }; };

// ---------- From a dashboard question ----------
// "figures" must already be safe to show. One low score with no count behind it is not a finding: it says what to collect.
export function fromBrief(kit: Template, brief: { id: string; label?: unknown; nextStep?: unknown; rules?: Rule[] }, figures: Figures, where: Where = {}): Finding[] {
  const next = (rule: Rule): { next?: Advice } => (typeof brief.nextStep === "string" && brief.nextStep.trim() ? { next: { text: brief.nextStep, by: "pact", cites: [{ rule: rule.id }] } } : {}), floor = groupMinimum(kit);
  return runBrief(brief, figures).flatMap((r): Finding[] => {
    const base = { rule: explain(r.rule, r.kind === "areas" ? `The score is ${r.scoreTest.lt !== undefined ? `below ${r.scoreTest.lt}%` : r.scoreTest.lte !== undefined ? `${r.scoreTest.lte}% or lower` : "one this project looks out for"}${r.countTest.gte !== undefined ? `, and ${r.countTest.gte} or more people answered` : ""}.` : `The two groups are ${r.level?.gap ?? 0} or more points apart.`), urgency: "important" as const, version: kit.version, ...where, cites: [{ rule: r.rule.id }], guesses: [], by: "pact" as const };
    if (r.kind === "areas") return r.areas.filter(a => a.status !== "clear" || (a.validResponses !== null && a.validResponses < floor)).map((a): Finding => {
      const id = key(where.collection, brief.id, r.rule.id, a.id), finding = r.rule.then?.finding ?? r.rule.id, needs = r.countTest.gte ?? (r.countTest.gt !== undefined ? r.countTest.gt + 1 : undefined), one = { ...base, id, about: "performance" as const, finding };
      // So few people that the score itself would tell what they said. Nothing of it goes on, and it is said whatever the score is: a line only for low scores would tell that it was low.
      if (a.validResponses !== null && a.validResponses < floor) return { ...one, state: "too-little", evidence: { section: a.label, answered: null }, missing: ["too-few-to-show"] };
      const evidence: Evidence = { section: a.label, value: a.score, unit: "percent", answered: a.validResponses, ...(needs !== undefined ? { needs } : {}) };
      return a.status === "flagged" ? { ...one, state: "found", evidence, missing: [], ...next(r.rule) } : { ...one, state: "too-little", evidence, missing: [a.status === "count-missing" ? "count" : "more-answers"] };
    });
    if (r.status === "clear" || !r.level) return [];
    const evidence: Evidence = { groups: [r.high, r.low].map(g => ({ name: g.label, value: g.score, ...(g.count !== undefined ? { count: g.count } : {}) })), gap: r.gap, unit: "points", answered: r.high.count !== undefined && r.low.count !== undefined ? r.high.count + r.low.count : null };
    return [{ ...base, id: key(where.collection, brief.id, r.rule.id), about: "agreement", state: r.status === "flagged" ? "found" : "check-first", finding: r.level.finding, evidence, missing: [...(r.status === "check-first" ? ["check-groups" as const] : []), ...(evidence.answered === null ? ["count" as const] : [])], ...(r.status === "flagged" ? next(r.rule) : {}) }];
  });
}

// ---------- From two sides ----------
const both = (rule: FlagRule): string => { const t = rule.when?.allPerspectives?.answer; return t?.gte !== undefined ? `Both sides rated it ${t.gte} or higher.` : t?.lte !== undefined ? `Both sides rated it ${t.lte} or lower.` : "Both sides' ratings together ask for it."; };
// Two people can agree that something is weak. So the same question may give a finding about how it goes, and none about how far the views are apart.
export function fromComparison(kit: Template, c: Comparison, where: Where = {}): Finding[] {
  if (c.status !== "compared" || !kit.comparison) return [];
  const { value: high, minus: low } = kit.comparison.direction, gapRule = ruleOf(kit, "gap", r => r.between === "perspectives") as GapRule | undefined, flags = (kit.rules ?? []).filter((r): r is FlagRule => r.kind === "flag" && r.scope === "item" && r.enabled !== false), name = (id: string) => kit.organization?.perspectives?.find(p => p.id === id)?.label ?? id, top = urgentTier(kit), least = Math.max(...c.ranked.map(r => r.tier));
  // The most urgent first, in the project's one order (decision D22). What is in no level, such as a shared strength, comes after.
  const place = new Map(c.ranked.map((r, n) => [r.id, n])), rows = [...c.rows].sort((a, b) => (place.get(a.id) ?? c.rows.length) - (place.get(b.id) ?? c.rows.length));
  return rows.flatMap((row): Finding[] => {
    const evidence = (): Evidence => ({ ...about(kit, row.id), sides: [high, low].map(s => { const answer = row.raw[s] ?? null, o = answer === null || row.points[s] !== null ? undefined : scaleOf(kit, row.item)?.options.find(x => x.value === answer); return { side: name(s), answer, says: o?.label ?? null }; }), gap: row.gap, unit: "rating", answered: [high, low].filter(s => row.raw[s] !== null && row.raw[s] !== undefined).length });
    const rank = c.ranked.find(r => r.id === row.id), urgency: Urgency = !rank ? "note" : rank.reasons.some(r => r.tier === top) ? "urgent" : rank.tier === least && least !== top ? "small" : "important";
    const make = (rule: Rule, about: About, state: State, finding: string, short: string, missing: Missing[] = []): Finding => ({ id: key(where.collection, rule.id, row.id, finding), about, state, urgency, finding, evidence: evidence(), rule: explain(rule, short), version: kit.version, ...where, cites: [{ rule: rule.id }], guesses: [], missing, by: "pact" });
    const out: Finding[] = [], level = gapRule && row.gap !== null ? [...gapRule.levels].sort((a, b) => b.gap - a.gap).find(l => Math.abs(row.gap!) >= l.gap) : undefined;
    if (gapRule && level && level.gap > 0) out.push(make(gapRule, "agreement", "found", level.finding, `The two ratings are ${level.gap} or more apart.`));
    if (gapRule && !row.paired) for (const f of new Set(row.findings.map(f => f.finding).filter(f => gapRule.missing?.some(m => m.finding === f)))) out.push(make(gapRule, "coverage", "too-little", f, "One side gave a rating, and the other didn't.", ["other-side"]));
    for (const rule of flags) {
      if (rule.then && row.findings.some(f => f.finding === rule.then!.finding)) { const f = make(rule, "performance", "found", rule.then.finding, both(rule)); out.push(row.item.fix ? { ...f, next: { text: row.item.fix, by: "pact", cites: [{ rule: rule.id }] } } : f); }
      // Every rating may have a response. It stands out only where something is wrong or missing, and then for the lowest rating.
      const low = Math.min(...Object.values(row.points).filter(p => p !== null)), matter = row.responses.filter(r => row.points[r.perspective] === null || (place.has(row.id) && row.points[r.perspective] === low));
      for (const response of new Set(matter.filter(r => rule.cases?.some(k => k.then.response === r.response)).map(r => r.response))) { const gave = matter.some(r => r.response === response && row.points[r.perspective] !== null); out.push(make(rule, "performance", gave ? "found" : "too-little", response, gave ? "This question matters a lot here, and this rating asks for action." : "This question matters a lot here, and one side gave no rating.", gave ? [] : ["other-side"])); }
    }
    return out;
  });
}

// ---------- From an official result ----------
// The fixes, in the project's own order. One official form speaks for the whole place, so "how many answered" is one, and that is said.
export function fromScore(kit: Template, score: Score, where: Where = {}, answers: Answers = {}): Finding[] {
  const said = (id: string) => { const i = kit.items?.find(x => x.id === id), o = i && scaleOf(kit, i)?.options.find(x => x.value === answers[id]); return o?.label ? { said: o.label } : {}; };
  const sort = ruleOf(kit, "sort", r => r.target === "fixes"), band = ruleOf(kit, "band", r => (r.appliesTo ?? []).includes("overall")) as BandRule | undefined, rule = sort ?? band;
  if (!score.complete || !rule) return [];
  return score.fixes.map((f): Finding => ({ id: key(where.collection, rule.id, f.id), about: "performance", state: "found", urgency: f.mustHave ? "urgent" : "important", finding: f.mustHave ? "must-have" : "fix", evidence: { ...about(kit, f.id), ...said(f.id), answered: 1 }, rule: explain(rule, f.mustHave ? "This is a must-have, and it isn't fully in place." : "This isn't fully in place, and it costs points."), version: kit.version, ...where, cites: [{ rule: rule.id }], guesses: [], missing: [], next: { text: f.text, by: "pact", cites: [{ rule: rule.id }] }, by: "pact" }));
}

// ---------- From answers next to an approved source ----------
// For example: so many people say something takes longer than the source allows. It cites the question, the number of answers and the place in the source.
export function fromCount(kit: Template, { item, met, of, finding, cite, needs, guesses = [], next }: { item: string; met: number | null; of: number | null; finding: string; cite: Cite; needs?: number; guesses?: string[]; next?: Advice }, where: Where = {}): Finding {
  const known = met !== null && of !== null && of > 0, floor = groupMinimum(kit), least = Math.max(floor, needs ?? 0), base = { id: key(where.collection, item, finding), about: "performance" as const, urgency: "important" as const, finding, version: kit.version, ...where, cites: [cite], guesses, by: "pact" as const };
  if (known && of < floor) return { ...base, state: "too-little", evidence: { ...about(kit, item), answered: null }, missing: ["too-few-to-show"] };
  const enough = known && of >= least;
  return { ...base, state: enough ? "found" : "too-little", evidence: { ...about(kit, item), answered: of, ...(known ? { met, value: percent(met, of)!, unit: "percent" as const } : {}), ...(least > floor ? { needs: least } : {}) }, missing: known ? (enough ? [] : ["more-answers"]) : ["count"], ...(enough && next ? { next } : {}) };
}

// ---------- In words ----------
// A person may write down what they saw, with no number at all. A percentage without a count behind it is pointed out.
export function inWords(kit: Template, f: { id: string; observation: string; item?: string; answered?: number; guesses?: string[]; cites?: Cite[]; next?: Advice; by?: "person" | "ai" }, where: Where = {}): Finding {
  const bare = /\d\s*%/.test(f.observation) && f.answered === undefined;
  return { id: f.id, about: "words", state: "found", urgency: "note", finding: "", observation: f.observation.trim(), ...(f.item || f.answered !== undefined ? { evidence: { ...(f.item ? about(kit, f.item) : {}), answered: f.answered ?? null } } : {}), version: kit.version, ...where, cites: f.cites ?? [], guesses: f.guesses ?? [], missing: bare ? ["count"] : [], ...(f.next ? { next: f.next } : {}), by: f.by ?? "person" };
}

// ---------- Sources ----------
export type SourceWarning = "unknown" | "to-check" | "old" | "no-date";
const MONTHS = 24; // judgment, not measured. A project can set its own.
export interface FindingSettings { sourceOldAfterMonths?: number }
export function sourceWarnings(kit: Template, id: string, today: string, months = MONTHS): SourceWarning[] {
  const s = kit.sources?.find(x => x.id === id);
  if (!s) return ["unknown"];
  const day = /^\d{4}(-\d\d(-\d\d)?)?$/.exec(s.date ?? "")?.[0], limit = new Date(`${today}T00:00:00Z`); limit.setUTCMonth(limit.getUTCMonth() - months);
  // Only a year or a month is known: the last day of it counts, so a source is never called old too early.
  const until = day === undefined ? undefined : day.length === 4 ? `${day}-12-31` : day.length === 7 ? `${day}-31` : day;
  return [...(s.status === "approved" ? [] : ["to-check" as const]), ...(until === undefined ? ["no-date" as const] : until < limit.toISOString().slice(0, 10) ? ["old" as const] : [])];
}
// Advice may go into a plan or a report only with a source the project really has. A rule counts only for what PACT found with that rule: an AI or a person can't lean on one.
export function mayUse(kit: Template, advice: Advice): boolean {
  const rules = new Set([...(kit.rules ?? []), ...(kit.briefs ?? []).flatMap(b => b.rules ?? [])].map(r => r.id));
  return advice.cites.some(c => (c.source !== undefined && kit.sources?.some(s => s.id === c.source) === true) || (advice.by === "pact" && c.rule !== undefined && rules.has(c.rule)));
}
export interface Explained { known: Finding; guesses: string[]; missing: Missing[]; warnings: { source: string; title: string; warning: SourceWarning }[]; sources: { title: string; where?: string; link?: string }[]; next: (Advice & { usable: boolean }) | null }
// Everything a page or a report shows about one finding. What is known and what is guessed are two lists, never one sentence.
export function explained(kit: Template, f: Finding, today: string, settings: FindingSettings = {}): Explained {
  const cites = [...f.cites, ...(f.next?.cites ?? [])].filter((c, n, all) => c.source !== undefined && all.findIndex(x => x.source === c.source && x.where === c.where) === n), ids = [...new Set(cites.map(c => c.source!))], usable = f.next ? mayUse(kit, f.next) : false;
  const { guesses, missing, next: _n, ...known } = f;
  return {
    known: { ...known, guesses: [], missing: [] }, guesses, missing: [...missing, ...(f.next && !usable ? ["source" as const] : [])],
    warnings: ids.flatMap(id => sourceWarnings(kit, id, today, settings.sourceOldAfterMonths).map(warning => ({ source: id, title: kit.sources?.find(s => s.id === id)?.title ?? id, warning }))),
    sources: cites.flatMap(c => { const s = kit.sources?.find(x => x.id === c.source); return s ? [{ title: s.title, ...(c.where ? { where: c.where } : {}), ...(s.link && /^https?:\/\//.test(s.link) ? { link: s.link } : {}) }] : []; }), next: f.next ? { ...f.next, usable } : null,
  };
}
// For different readers. The short one has fewer lines, never other numbers. Advice that can't be used is left out of both.
export function forReport(kit: Template, list: Finding[], reader: "short" | "full", today: string, settings?: FindingSettings) {
  const found = list.filter(f => reader === "full" || f.state === "found");
  return found.map(f => { const e = explained(kit, f, today, settings), next = e.next?.usable ? e.next : null; return reader === "full" ? { ...e, next } : { known: e.known, warnings: e.warnings, next }; });
}
// A saved finding keeps its numbers. This says if the same rule finds the same thing today.
export const sinceThen = (saved: Finding, now: Finding[]): "same" | "changed" | "gone" => { const f = now.find(x => x.id === saved.id); return !f ? "gone" : JSON.stringify([f.state, f.evidence, f.version]) === JSON.stringify([saved.state, saved.evidence, saved.version]) ? "same" : "changed"; };

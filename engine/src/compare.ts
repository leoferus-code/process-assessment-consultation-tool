// Comparing two perspectives on one subject, and who may open what.
import { questionsNow } from "./asking.ts";
import { matches, holds } from "./conditions.ts";
import { priority } from "./priority.ts";
import { needsFor, orderOf, pointsOf, ruleOf } from "./template.ts";
import type { Ranked } from "./priority.ts";
import type { Answer, Collection, FlagRule, Item, Numbers, Submission, Perspective, SupportRequest, Template } from "./types.ts";

export interface Finding { finding: string; autoAssign: boolean | null }
export interface Row {
  id: string; item: Item; raw: Record<string, Answer | null>; points: Numbers; gap: number | null; paired: boolean;
  findings: Finding[]; responses: { perspective: string; response: string }[]; supportRequests: SupportRequest[];
  hiddenFor: string[]; // sides that were never shown this question, because of an earlier answer
  alwaysVisible: boolean; needs: ReturnType<typeof needsFor>;
}
export interface Comparison {
  status: "waiting" | "compared"; excluded: { perspective: string; reason: string }[]; rows: Row[];
  ranked: Ranked[]; lead: Ranked | null; urgent: Ranked[]; coverage: { paired: number; eligible: number };
}

const SENT = new Set(["submitted", "locked", "released"]);

// Reasons are fixed sentences, so they can never carry private content.
function whyExcluded(collection: Collection, submission: Submission | undefined): string | null {
  if (!submission) return "Not started.";
  if (!SENT.has(submission.state)) return "Not sent yet.";
  if (submission.event && submission.event !== collection.id) return "Belongs to a different event.";
  if (submission.scale && collection.scale && submission.scale !== collection.scale) return "Uses a different answer scale.";
  return null;
}

// A project can have any number of sides. A comparison looks at the two it names.
function comparedSides(kit: Template): Perspective[] {
  const direction = kit.comparison?.direction;
  return (kit.organization?.perspectives || []).filter(p => !direction || p.id === direction.value || p.id === direction.minus);
}

export function compare(kit: Template, collection: Collection): Comparison {
  const perspectives = comparedSides(kit), order = orderOf(kit);
  if (!perspectives.length || !kit.comparison || !order) throw new Error("This template does not compare perspectives");
  const { value: high, minus: low } = kit.comparison.direction, visible = kit.comparison.alwaysVisible || [];
  const usable: Record<string, Submission> = {}, excluded: Comparison["excluded"] = [];
  for (const p of perspectives) {
    const submission = (collection.submissions || []).find(s => s.perspective === p.id);
    const reason = whyExcluded(collection, submission);
    if (reason) excluded.push({ perspective: p.id, reason });
    else usable[p.id] = submission!;
  }
  const waiting = excluded.length > 0;
  const items = (kit.items || []).filter(i => i.shared !== false && (!i.scopes || !collection.scope || i.scopes.includes(collection.scope)));
  const gapRule = ruleOf(kit, "gap", r => r.between === "perspectives");
  const flags = (kit.rules || []).filter((r): r is FlagRule => r.kind === "flag" && r.scope === "item" && r.enabled !== false);

  const follow = items.some(i => i.askWhen), sees = new Map(Object.entries(usable).map(([id, s]) => [id, new Set(follow ? questionsNow(kit, { ...(collection.scope ? { scope: collection.scope } : {}), perspective: id }, s.answers || {}).map(i => i.id) : [])]));
  const ratings: Record<string, Numbers> = {};
  const every = items.map((item): Row => {
    const raw: Row["raw"] = {}, points: Numbers = {}, hiddenFor = item.askWhen ? Object.keys(usable).filter(id => !sees.get(id)!.has(item.id)) : [];
    for (const p of perspectives) {
      const value = hiddenFor.includes(p.id) ? null : usable[p.id]?.answers?.[item.id] ?? null;
      raw[p.id] = value;
      points[p.id] = value === null ? null : pointsOf(kit, item, value);
    }
    ratings[item.id] = points;
    const a = points[high] ?? null, b = points[low] ?? null, paired = a !== null && b !== null;
    const gap = paired ? a - b : null; // keeps its direction
    const findings: Finding[] = [], note = (finding: string) => findings.push({ finding, autoAssign: null });
    if (gap !== null && gapRule) {
      const level = [...gapRule.levels].sort((x, y) => y.gap - x.gap).find(l => Math.abs(gap) >= l.gap);
      if (level) note(level.finding);
    }
    if (!paired && !waiting && gapRule) for (const m of gapRule.missing || []) {
      const fits = (want: string, id: string) => (want === "numeric" ? points[id] !== null : raw[id] === want);
      const [x, y] = m.pair;
      if ((fits(x, high) && fits(y, low)) || (fits(x, low) && fits(y, high))) note(m.finding);
    }
    const responses: Row["responses"] = [];
    for (const rule of flags) {
      if (rule.where && !holds(rule.where, { item, answers: raw, gap })) continue;
      if (rule.cases) {
        for (const p of perspectives) for (const c of rule.cases)
          if (matches(c.when.answer, raw[p.id])) responses.push({ perspective: p.id, response: c.then.response });
      } else if (rule.when && rule.then && holds(rule.when, { item, answers: raw, gap })) {
        findings.push({ finding: rule.then.finding, autoAssign: rule.then.autoAssign ?? null });
      }
    }
    const supportRequests = Object.values(usable).flatMap(s => s.supportRequests || []).filter(r => r.item === item.id);
    return {
      id: item.id, item, raw, points, gap, paired, findings, responses, supportRequests, hiddenFor,
      alwaysVisible: visible.some(k => (k === "supportRequests" ? supportRequests.length > 0 : item[k] === true)),
      needs: perspectives.flatMap(p => needsFor(kit, item, p.id, raw[p.id] ?? null)),
    };
  });

  // A question that nobody was shown isn't part of this comparison. One that a single side saw is listed, but isn't counted as a missing pair.
  const rows = every.filter(r => !r.hiddenFor.length || r.hiddenFor.length < Object.keys(usable).length || r.supportRequests.length);
  const ranked = priority(items, ratings, order);
  return {
    status: waiting ? "waiting" : "compared",
    excluded, rows, ranked,
    // While one side is missing nothing leads. A critical answer already sent still goes to review.
    lead: waiting ? null : ranked[0] || null,
    urgent: waiting ? ranked : [],
    coverage: { paired: rows.filter(r => r.paired).length, eligible: rows.filter(r => !r.hiddenFor.length).length },
  };
}

export function programCoverage(results: Comparison[]): { paired: number; total: number } {
  return { paired: results.filter(r => r.coverage.paired > 0).length, total: results.length };
}

// "form": a person filling in one side. They see the other side only after release.
// "review": the role the template names to release results. It opens once every side is locked in.
export function canOpen(kit: Template, collection: Collection, { role, as }: { role: string; as?: string }, perspectiveId: string): boolean {
  const perspectives = kit.organization?.perspectives || [];
  const own = perspectives.find(p => p.id === perspectiveId)?.role === role;
  if (collection.released) return own || perspectives.some(p => p.role === role);
  if (as === "review") return perspectives.length > 0 && role === kit.collection?.release?.by && comparedSides(kit).every(p => !whyExcluded(collection, (collection.submissions || []).find(s => s.perspective === p.id)));
  return own;
}

// Made-up answers for any project, so an owner can see it work before anybody answers. The same seed always gives the same answers.
import { questionsNow } from "./asking.ts";
import { groupMinimum } from "./privacy.ts";
import { SAMPLE_FORMAT } from "./samples.ts";
import { scoreOne } from "./scores.ts";
import { levelRule, needsFor, orderOf, questionsFor, scaleOf } from "./template.ts";
import type { Sample, SampleCollection } from "./samples.ts";
import type { AnswerValue, Given } from "./answers.ts";
import type { Answers, Item, Response, Submission, Template } from "./types.ts";

export const SITUATIONS = { good: "Mostly good answers", borderline: "Mixed answers, near the lines between levels", poor: "Mostly low answers", few: "Too few people to show a group", "one-side": "One side hasn't answered yet" };
export type Situation = keyof typeof SITUATIONS;
export const MADE_UP = "Made-up answers from PACT, to try the project. Nobody said this.";

function dice(seed: number) {
  let s = seed | 0;
  const next = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, pick: <T>(l: readonly T[]): T => l[Math.floor(next() * l.length)]! };
}
type Dice = ReturnType<typeof dice>;
const HOW: Record<string, number> = { good: 0.95, borderline: 0.6, poor: 0.12 };

// One answer. "height" is how good it should be, from 0 to 1.
function answerTo(kit: Template, item: Item, d: Dice, height: number): AnswerValue | null {
  if (item.type === "text") return d.pick(["This is a made-up comment.", "Made up: it went well most of the time.", "Made up: waiting took too long.", "Made up: I would change one thing."]);
  if (item.type === "number") { const low = item.min ?? 0, high = item.max ?? low + 10; return Math.min(high, Math.max(low, Math.round(low + (high - low) * d.next()))); }
  if (item.type === "date") return `2026-0${1 + Math.floor(d.next() * 9)}-1${Math.floor(d.next() * 10)}`;
  const options = scaleOf(kit, item)?.options.filter(o => !o.missing) || [];
  if (!options.length) return null; // the choices aren't written yet
  if (item.type === "many") { const some = options.filter(() => d.next() < 0.5).map(o => o.value); return some.length ? some : [d.pick(options).value]; }
  const sorted = options.some(o => o.points !== undefined) ? options.filter(o => o.points !== undefined).sort((a, b) => a.points! - b.points!) : null;
  if (!sorted) return d.pick(options).value;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * (height + (d.next() - 0.5) * 0.5))))]!.value;
}
// Answers are given in order, so a question that depends on another is only answered when it opens.
export function fill(kit: Template, setting: { stage?: string; scope?: string; perspective?: string }, seed: number, height: number): Given {
  const d = dice(seed), out: Given = {};
  for (let more = true; more; ) { more = false; for (const i of questionsNow(kit, setting, out)) if (out[i.id] === undefined) { out[i.id] = answerTo(kit, i, d, height); more = true; } }
  return out;
}
const notesFor = (kit: Template, side: string, answers: Given): Record<string, string> => Object.fromEntries(Object.entries(answers).filter(([id, v]) => v !== null && typeof v !== "object" && needsFor(kit, kit.items!.find(i => i.id === id)!, side, v as string | number).some(n => n.required)).map(([id]) => [id, "Made-up note."]));

export function simulate(kit: Template, situation: Situation, seed = 1): Sample {
  const d = dice(seed * 7919), sides = kit.organization?.perspectives || [], roles = kit.organization?.roles || [], stages = kit.stages || [], floor = groupMinimum(kit), height = HOW[situation] ?? 0.6;
  const sample: Sample = { schema: SAMPLE_FORMAT, note: MADE_UP, template: { id: kit.id, version: kit.version } };
  if (sides.length) {
    const scope = kit.collection?.scopes?.[0]?.id, people = situation === "few" ? 1 : 4, compared = kit.comparison?.direction;
    sample.collections = Array.from({ length: people }, (_, n): SampleCollection => ({ id: `example-${n + 1}`, label: `Example ${n + 1} (made up)`, subject: `Person ${n + 1} (made up)`, round: 1, ...(scope ? { scope } : {}), submissions: sides.map((p, k): Submission => {
      if (situation === "one-side" && p.id === (compared?.value ?? sides.at(-1)!.id)) return { perspective: p.id, state: "not started" };
      const answers = fill(kit, { ...(scope ? { scope } : {}), perspective: p.id }, seed * 100 + n * 10 + k, height + (d.next() - 0.5) * 0.4);
      return { perspective: p.id, state: "submitted", respondent: `${roles.find(r => r.id === p.role)?.label ?? p.role} ${n + 1} (made up)`, answers: answers as Answers, evidence: notesFor(kit, p.id, answers) };
    }) }));
    return sample;
  }
  // One form from each role that gives a name, and a group from each of the others.
  const forms = (roles.length ? roles : [{ id: "", givesName: false }]).flatMap(r => Array.from({ length: r.givesName ? 1 : situation === "few" ? 1 : Math.max(3, floor + 1) }, () => r.id)), stage = stages.at(-1)?.id;
  sample.responses = forms.map((role, n): Response => ({ role, date: `2026-01-${String(10 + (n % 18)).padStart(2, "0")}`, ...(stage ? { stage } : {}), answers: fill(kit, stage ? { stage } : {}, seed * 100 + n, height) as Answers }));
  return sample;
}

// Can a form end at every level? It looks for one form for each level, and lists the levels nobody seems able to reach.
export function reachLevels(kit: Template): { level: string; reached: boolean; example: Answers | null }[] {
  const rule = levelRule(kit);
  if (!rule) return [];
  const stage = kit.stages?.at(-1)?.id, found = new Map<string, Answers>();
  for (let n = 0; n < 600 && found.size < rule.bands.length; n++) { const answers = fill(kit, stage ? { stage } : {}, n + 1, (n % 41) / 40) as Answers, { level } = scoreOne(kit, answers, stage); if (level && !found.has(level)) found.set(level, answers); }
  return rule.bands.map(b => ({ level: b.band, reached: found.has(b.band), example: found.get(b.band) ?? null }));
}
export const canSimulate = (kit: Template): Situation[] => { const sides = Boolean(kit.organization?.perspectives?.length), graded = Boolean(levelRule(kit) || orderOf(kit)); return (Object.keys(SITUATIONS) as Situation[]).filter(s => questionsFor(kit).length > 0 && (s !== "one-side" || sides) && (graded || !["borderline", "poor"].includes(s))); };

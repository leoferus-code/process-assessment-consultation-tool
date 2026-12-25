// Questions that depend on an earlier answer. The setting is "askWhen" on a question.
// A question that was never shown is recorded as "hidden". It is never a low score, and never "unanswered".
import { matches } from "./conditions.ts";
import { questionsFor, scaleOf } from "./template.ts";
import type { Answer, Item, Template, Test } from "./types.ts";

export interface Ask { question?: string; answer?: Test; all?: Ask[]; any?: Ask[] }
export interface Setting { stage?: string; scope?: string; perspective?: string }
export const CAN_LEAD = ["rating", "choice", "many", "number"]; // what another question may depend on

export const asksAbout = (ask: Ask | undefined): string[] => (ask ? [...new Set([...(ask.question ? [ask.question] : []), ...[...(ask.all || []), ...(ask.any || [])].flatMap(asksAbout)])] : []);

// Several choices at once: "eq" and "in" look for one of them, "not" asks that it isn't there.
function said(test: Test, given: unknown): boolean {
  if (given === null || given === undefined || given === "" || (typeof given === "object" && !Array.isArray(given))) return false; // no answer opens nothing
  if (!Array.isArray(given)) return matches(test, given);
  return given.length > 0 && Object.entries(test).every(([op, want]) => (op === "not" ? given.every(v => matches({ not: want as Answer }, v)) : given.some(v => matches({ [op]: want }, v))));
}
export function opens(ask: Ask, given: Record<string, unknown>): boolean {
  return (!ask.question || said(ask.answer || {}, given[ask.question])) && (!ask.all || ask.all.every(a => opens(a, given))) && (!ask.any || ask.any.some(a => opens(a, given)));
}

// The questions a person sees at this moment, with what they have answered so far.
// A question that isn't shown counts as not answered, so what depends on it stays closed too.
export function questionsNow(kit: Template, setting: Setting, given: Record<string, unknown>): Item[] {
  const all = questionsFor(kit, setting);
  if (!all.some(i => i.askWhen)) return all;
  const byId = new Map(all.map(i => [i.id, i])), known = new Map<string, boolean>();
  const shown = (id: string): boolean => {
    const item = byId.get(id);
    if (!item) return false;
    if (!known.has(id)) { known.set(id, false); known.set(id, !item.askWhen || opens(item.askWhen, Object.fromEntries(asksAbout(item.askWhen).filter(shown).map(q => [q, given[q]])))); } // a circle stays closed
    return known.get(id)!;
  };
  return all.filter(i => shown(i.id));
}

// Every question this one waits for, also through others.
export function waitsFor(kit: Template, id: string): string[] {
  const items = new Map((kit.items || []).map(i => [i.id, i])), out = new Set<string>(), look = (q: string) => { for (const x of asksAbout(items.get(q)?.askWhen)) if (!out.has(x)) { out.add(x); look(x); } };
  look(id);
  return [...out];
}

const MOST = 5000, MOST_SETS = 10;
const testsOn = (ask: Ask | undefined, q: string): Test[] => (ask ? [...(ask.question === q && ask.answer ? [ask.answer] : []), ...[...(ask.all || []), ...(ask.any || [])].flatMap(a => testsOn(a, q))] : []);
// Can anybody ever see this question? It tries one answer of every kind that could matter. Null: too many ways to try them all.
export function canBeReached(kit: Template, id: string): boolean | null {
  const items = new Map((kit.items || []).map(i => [i.id, i])), lead = waitsFor(kit, id).map(q => items.get(q)).filter(i => i !== undefined), chain = [...lead, ...(items.has(id) ? [items.get(id)!] : [])], small = { ...kit, items: chain };
  let unsure = false;
  const choices = lead.map((q): unknown[] => {
    const tests = chain.flatMap(i => testsOn(i.askWhen, q.id));
    let list: unknown[];
    if (q.type === "number") {
      const near = [...new Set(tests.flatMap(t => Object.values(t).flat().map(Number).filter(n => !isNaN(n))))].sort((a, b) => a - b), low = q.min ?? (near[0] ?? 0) - 1, high = q.max ?? (near.at(-1) ?? 0) + 1, points = [...new Set([low, ...near.filter(n => n > low && n < high), high])];
      list = points.flatMap((n, i) => (i ? [(points[i - 1]! + n) / 2, n] : [n]));
    } else {
      const values = scaleOf(kit, q)?.options.map(o => o.value) || [];
      if (q.type !== "many") list = values;
      else {
        const named = values.filter(v => tests.some(t => [t.eq, t.not, ...(t.in || [])].some(x => String(x) === String(v)))), other = values.find(v => !named.includes(v));
        if (named.length > MOST_SETS || tests.some(t => ["gte", "lte", "gt", "lt"].some(k => k in t))) { unsure = true; list = [...values.map(v => [v]), values]; }
        else list = Array.from({ length: 2 ** named.length }, (_, n) => named.filter((_, i) => n & (1 << i))).flatMap(set => (other === undefined ? [set] : [set, [...set, other]])).filter(set => set.length);
      }
    }
    // Two answers that every condition treats alike need only one try.
    return [...new Map([...list, null].map(v => [tests.map(t => said(t, v)).join(), v] as const)).values()];
  });
  // Places that show the same questions of this chain need only one try too.
  const sees = (settings: Setting[]) => [...new Map(settings.map(s => [questionsFor(small, s).map(i => i.id).join("\n"), s] as const)).values()], sides = kit.organization?.perspectives || [];
  const places = sees([{}, ...(kit.stages || []).map(s => ({ stage: s.id }))]).flatMap(a => sees([{}, ...(kit.collection?.scopes || []).map(s => ({ scope: s.id }))]).flatMap(b => sees(sides.length ? sides.map(p => ({ perspective: p.id })) : [{}]).map(c => ({ ...a, ...b, ...c })))).filter(s => questionsFor(small, s).some(i => i.id === id));
  if (!places.length) return false;
  const ways = choices.reduce((n, c) => n * c.length, 1);
  if (ways * places.length > MOST) return null;
  for (let n = 0; n < ways; n++) {
    let left = n; const given: Record<string, unknown> = {};
    choices.forEach((c, i) => { given[lead[i]!.id] = c[left % c.length]; left = Math.floor(left / c.length); });
    if (places.some(s => questionsNow(small, s, given).some(i => i.id === id))) return true;
  }
  return unsure ? null : false;
}

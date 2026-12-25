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

const MOST = 20000;
// Can anybody ever see this question? It tries every answer that could matter. Null: too many to try.
export function canBeReached(kit: Template, id: string): boolean | null {
  const items = new Map((kit.items || []).map(i => [i.id, i])), lead = waitsFor(kit, id).map(q => items.get(q)).filter(i => i !== undefined);
  const limits = (ask: Ask | undefined, q: string): number[] => (ask ? [...(ask.question === q ? Object.values(ask.answer || {}).flat().map(Number).filter(n => !isNaN(n)) : []), ...[...(ask.all || []), ...(ask.any || [])].flatMap(a => limits(a, q))] : []);
  const choices = lead.map((q): unknown[] => {
    if (q.type === "number") { const near = [...items.values()].flatMap(i => limits(i.askWhen, q.id)).flatMap(n => [n - 1, n - 0.5, n, n + 0.5, n + 1]); return [...new Set([...near, q.min ?? 0, q.max ?? 0])].filter(n => (q.min === undefined || n >= q.min) && (q.max === undefined || n <= q.max)); }
    const values = scaleOf(kit, q)?.options.map(o => o.value) || [];
    return q.type === "many" ? [...values.map(v => [v]), ...values.flatMap((v, i) => values.slice(i + 1).map(w => [v, w])), values] : values;
  }).map(list => [...list, null]);
  const settings: Setting[] = [undefined, ...(kit.stages || []).map(s => s.id)].flatMap(stage => [undefined, ...(kit.collection?.scopes || []).map(s => s.id)].flatMap(scope => [undefined, ...(kit.organization?.perspectives || []).map(p => p.id)].map(perspective => ({ ...(stage ? { stage } : {}), ...(scope ? { scope } : {}), ...(perspective ? { perspective } : {}) }))));
  const places = settings.filter(s => questionsFor(kit, s).some(i => i.id === id)), ways = choices.reduce((n, c) => n * c.length, 1);
  if (!places.length) return false;
  if (ways * places.length > MOST) return null;
  for (let n = 0; n < ways; n++) {
    let left = n; const given: Record<string, unknown> = {};
    choices.forEach((c, i) => { given[lead[i]!.id] = c[left % c.length]; left = Math.floor(left / c.length); });
    if (places.some(s => questionsNow(kit, s, given).some(i => i.id === id))) return true;
  }
  return false;
}

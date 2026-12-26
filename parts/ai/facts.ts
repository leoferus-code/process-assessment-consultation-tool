// Turns a finding of PACT into facts for the gate. Whether it may leave is decided there. This file only says honestly what kind of information it is.
import type { Template } from "../../engine/src/index.ts";
import type { Value } from "./checks.ts";
import type { Fact } from "./gate.ts";

// What the part for findings gives, as far as it is needed here. Every field may be missing, because another part made it.
export interface FindingLike {
  sourceNames?: { title: string; where?: string }[];
  id: string; title?: string; says?: string; observation?: string; finding?: string; about?: string; state?: string; collection?: string; item?: string; version?: string; missing?: string[]; guesses?: string[]; sources?: unknown[]; interpretation?: string; limits?: string;
  evidence?: { question?: string; item?: string; section?: string; groups?: { name: string; value: number; count?: number }[]; value?: number; unit?: string; met?: number; answered?: number | null; needs?: number; sides?: { side: string; answer: string | number | null }[]; gap?: number | null } | string;
  rule?: { id: string; explain?: string; short?: string }; cites?: { source?: string; where?: string; rule?: string }[];
}
const short = (n: number) => Math.round(n * 10) / 10, units: Record<string, string> = { percent: "%", points: "points", rating: "on the answer scale" };
const own = (about: Fact["about"], ref: string, what: string): Fact => ({ about, ref, kind: "official", released: true, hidden: false, facts: { what } });

// "personal": the round is about one person, so everything in it is about that person. "released": the round it came from is finished and released.
export function factsOf(f: FindingLike, kit: Template, { personal, released }: { personal: boolean; released: boolean }): Fact[] {
  const e = typeof f.evidence === "object" && f.evidence ? f.evidence : null, rule1 = kit.rules?.find(r => r.id === f.rule?.id)?.kind, kind = personal || e?.sides?.length ? "person" as const : rule1 === "sort" || rule1 === "band" ? "official" as const : "group" as const, hidden = (f.missing ?? []).includes("too-few-to-show"), about = { kind, released, hidden },
    // How many people it rests on. With a result and no count, nobody knows, and then the gate keeps it here.
    answered = !e ? undefined : typeof e.answered === "number" ? e.answered : [e.value, e.met, e.gap].some(x => typeof x === "number") || e.groups?.length ? null : undefined, rests = answered === undefined ? {} : { answered, ...(e?.groups?.length ? { each: e.groups.map(g => (typeof g.count === "number" ? g.count : null)) } : {}) };
  const question = e?.question ?? kit.items?.find(i => i.id === (e?.item ?? f.item))?.text, numbers: Value[] = [], add = (name: string, value: unknown, unit?: string) => { if (typeof value === "number" && Number.isFinite(value)) numbers.push({ name, value: short(value), ...(unit ? { unit } : {}) }); else if (typeof value === "string" && value) numbers.push({ name, value }); };
  if (e) {
    add("the result", e.value, units[e.unit ?? ""]); add("who gave that answer", e.met, "people"); add("who answered", e.answered, "people"); add("answers that are needed", e.needs, "people"); add("the difference", e.gap, e.unit === "percent" ? "points" : undefined);
    for (const g of e.groups ?? []) add(g.name, g.value, units[e.unit === "points" ? "percent" : e.unit ?? ""]);
    for (const s of e.sides ?? []) add(`answer from: ${s.side}`, s.answer);
  }
  const say = [f.title, f.says].filter(Boolean).map(x => (/[.!?"]$/.test(x!) ? x : `${x}.`)).join(" ") || f.observation || f.finding || "", state = f.state === "too-little" ? " There is not enough evidence yet." : f.state === "check-first" ? " Check this first, before anyone relies on it." : "";
  const out: Fact[] = [{ about: "finding", ref: f.id, ...about, facts: { what: `${say}${state}`, numbers, ...rests } }];
  if (question && question !== f.title) out.push({ about: "result", ref: e?.item ?? f.item ?? f.id, ...about, facts: { what: `The question was: ${question}${e?.section ? ` It belongs to: ${e.section}.` : ""}`, ...rests } });
  else if (e?.section) out.push({ about: "result", ref: `${f.id} section`, ...about, facts: { what: `It is about: ${e.section}.`, ...rests } });
  for (const [n, x] of [typeof f.evidence === "string" ? f.evidence : null, f.interpretation, f.limits, ...(f.guesses ?? []).map(g => `Only a guess: ${g}`)].entries()) if (x) out.push({ about: "result", ref: `${f.id} ${n}`, ...about, facts: { what: x, ...rests } });
  const rule = f.rule?.short || f.rule?.explain; if (rule) out.push(own("source", `rule ${f.rule!.id}`, `The rule that found it: ${rule}`));
  const sources = (kit.sources ?? []) as { id: string; title?: string; name?: string; version?: string; date?: string }[];
  for (const c of f.cites ?? []) { const s = sources.find(x => x.id === c.source); if (s) out.push(own("source", s.id, [s.title ?? s.name ?? s.id, c.where, s.version, s.date].filter(Boolean).join(", "))); }
  for (const [n, c] of (f.sourceNames ?? []).entries()) out.push(own("source", `source ${n}`, [c.title, c.where].filter(Boolean).join(", ")));
  return out;
}
// The list of the part for findings keeps what is known, what is guessed and what is missing apart. Here they come together again.
export function fromList(x: any): FindingLike | null {
  if (!x || typeof x !== "object" || typeof x.id !== "string") return null;
  const { cites: _c, ...known } = x.known ?? {};
  return { ...known, id: x.id, title: x.title, says: x.says, guesses: x.guesses ?? [], missing: x.missing ?? [], sourceNames: x.sources ?? [] };
}
export const taskFacts = (list: { id: string; text: string }[]): Fact[] => list.map(t => own("task", t.id, t.text));
export const mapFacts = (columns: string[], kit: Template): Fact[] => [...columns.map(c => own("column", c, c)), ...(kit.items ?? []).map(i => own("question", i.id, i.text ?? i.id))];
// "writer" says which person wrote it. A comment whose writer isn't known has none, and then it stays here.
export const commentFacts = (list: { id: string; text: string }[], writer: Map<string, string>, released: boolean): Fact[] => list.map(c => ({ about: "comment", ref: c.id, ...(writer.has(c.id) ? { who: writer.get(c.id)! } : {}), kind: "comment", released, hidden: false, facts: { what: "", wrote: c.text } }));

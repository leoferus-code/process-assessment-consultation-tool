// Changing a project, one plain step at a time. Every function gives back a new template and touches only what was asked.
import { describe, groupMinimum, orderOf, scaleOf, whatChanged } from "../../engine/src/index.ts";
import type { Item, Option, Rule, Scale, Section, Template } from "../../engine/src/index.ts";

export const slug = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32).replace(/-$/, "");
export function freshId(wanted: string, taken: string[]): string { let id = wanted, n = 2; while (taken.includes(id)) id = `${wanted}-${n++}`; return id; }
const idFor = (label: string, taken: string[], spare: string) => freshId(slug(label) || spare, taken);
const without = <T extends object>(o: T, ...keys: string[]): T => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) as T;
export const blankProject = (name: string, purpose: string): Template => ({ schema: "pact-template/0.3", id: `my-${slug(name) || "project"}`, version: "0.1.0", status: "draft", identity: { name: name.trim(), ...(purpose.trim() ? { purpose: purpose.trim() } : {}) }, items: [] }) as Template;

// ---------- Who ----------
export type Who = "nobody-named" | "roles" | "sides" | "open";
export const whoOf = (t: Template): Who => (t.organization?.perspectives?.length ? "sides" : t.organization?.roles?.length ? "roles" : t.privacy?.anonymous ? "nobody-named" : "open");
const role = (label: string, taken: string[], givesName: boolean) => ({ id: idFor(label, taken, "role"), label, givesName });
export const GAPS = [{ gap: 0, finding: "aligned" }, { gap: 1, finding: "discuss" }, { gap: 2, finding: "investigate" }];
const NEEDS_SIDES = ["gap", "tier", "require"], keepRules = (t: Template, drop: (r: Rule) => boolean) => (t.rules || []).filter(r => !drop(r));

export function setWho(t: Template, who: Who, names: string[]): Template {
  if (who === whoOf(t)) return t;
  const base = without(t, "organization", "comparison", "reports", "forms") as Template, privacy = without({ ...(t.privacy || {}) }, "anonymous", "matchAcrossRounds", "access"), collection = without({ ...(t.collection || {}) }, "release", "sequence", "scopeSetBy", "scopeShownTo", "blindUntilRelease", "lockOnSubmit", "severalObservers", "supportRequests", "invitation", "drafts"), items = (t.items || []).map(i => without(i, "perspectives", "team")), rules = keepRules(t, r => NEEDS_SIDES.includes(r.kind) || r.kind === "select" || (r.kind === "flag" && r.scope === "item") || (r.kind === "cap" && r.when.any.measure === "team"));
  const out: Template = { ...base, items, privacy, collection, rules };
  if (who === "nobody-named") out.privacy = { ...privacy, anonymous: true, matchAcrossRounds: false, minGroup: Math.max(3, groupMinimum(t)) };
  if (who === "roles") { const taken: string[] = [], roles = names.map(n => { const r = role(n, taken, false); taken.push(r.id); return r; }); Object.assign(out, { organization: { roles }, privacy: { ...privacy, access: roles.map(r => ({ role: r.id, may: ["fill-form", "own-result"] })) } }); return byRole(out); }
  if (who === "sides") {
    const taken: string[] = [], [a, b] = names.slice(0, 2).map(n => { const r = role(n, taken, true); taken.push(r.id); return r; }) as [ReturnType<typeof role>, ReturnType<typeof role>];
    out.organization = { roles: [a, b], perspectives: [{ id: `${a.id}-view`, label: `${a.label}'s view`, role: a.id }, { id: `${b.id}-view`, label: `${b.label}'s own view`, role: b.id }] };
    out.privacy = { ...privacy, access: [{ role: a.id, may: ["fill-form", "comparisons", "coaching", "history", "totals"] }, { role: b.id, may: ["fill-form", "own-comparison", "own-coaching", "own-history"] }] };
    out.comparison = { method: "one-to-one", numericOnly: true, direction: { value: `${b.id}-view`, minus: `${a.id}-view` }, consensusRating: "none", alwaysVisible: ["critical", "supportRequests"] };
    out.collection = { ...collection, lockOnSubmit: true, blindUntilRelease: true, release: { by: a.id, when: "manual" }, invitation: { generateLink: true, generateEmailDraft: true, send: "manual" } };
    out.rules = [...rules, { id: "difference", kind: "gap", between: "perspectives", explain: "How far apart the two views are. No gap is aligned, 1 point is worth a talk, 2 or more is worth a closer look.", levels: GAPS }];
  }
  return out;
}
export function addRole(t: Template, label: string): Template {
  const org = t.organization || {}, r = role(label, (org.roles || []).map(x => x.id), whoOf(t) === "sides");
  return byRole({ ...t, organization: { ...org, roles: [...(org.roles || []), r] }, privacy: { ...t.privacy, access: [...(t.privacy?.access || []), { role: r.id, may: whoOf(t) === "sides" ? ["totals"] : ["fill-form", "own-result"] }] } });
}
export function removeRole(t: Template, id: string): Template {
  return byRole({ ...t, organization: { ...t.organization, roles: (t.organization?.roles || []).filter(r => r.id !== id) }, privacy: { ...t.privacy, access: (t.privacy?.access || []).filter(a => a.role !== id) }, rules: keepRules(t, r => r.kind === "select" && r.from.role === id), ...(t.layouts ? { layouts: t.layouts.map(l => ({ ...l, ...(l.for ? { for: l.for.filter(f => f !== id) } : {}) })) } : {}) });
}
export const changeRole = (t: Template, id: string, more: { label?: string; givesName?: boolean }): Template => byRole({ ...t, organization: { ...t.organization, roles: (t.organization?.roles || []).map(r => (r.id === id ? { ...r, ...more } : r)) }, ...(more.givesName === false ? { rules: keepRules(t, r => r.kind === "select" && r.from.role === id) } : {}) });
// One team report for each role, so results by role show without any extra setting up. A project with teams of its own is left alone.
export function byRole(t: Template): Template {
  const roles = t.organization?.roles || [], own = (t.organization?.teams || []).some(x => !roles.some(r => r.id === x.id && r.team === x.id)) && (t.organization?.teams || []).length > 0;
  if (whoOf(t) !== "roles" || (own && !(t.reports || []).every(r => r.id.startsWith("by-role-"))) || (t.reports || []).some(r => !r.id.startsWith("by-role-"))) return t;
  return { ...t, organization: { ...t.organization, teams: roles.map(r => ({ id: r.id, label: r.label })), roles: roles.map(r => ({ ...r, team: r.id })) }, reports: roles.map(r => ({ id: `by-role-${r.id}`, type: "team-report", team: r.id, roles: [r.id], column: r.label, label: r.label })), items: (t.items || []).map(i => (i.team && !roles.some(r => r.id === i.team) ? without(i, "team") : i)) };
}
export const officialRole = (t: Template): string => { const r = (t.rules || []).find(x => x.kind === "select"); return r?.kind === "select" ? r.from.role : ""; };
export function setOfficial(t: Template, id: string): Template {
  const rules = keepRules(t, r => r.kind === "select"), label = t.organization?.roles?.find(r => r.id === id)?.label ?? id;
  if (!id) return { ...t, rules };
  const named = changeRole({ ...t, rules }, id, { givesName: true }), access = (named.privacy?.access || []).map(a => (a.role === id ? { ...a, may: [...new Set([...a.may, "team-reports"])] } : a));
  return { ...named, privacy: { ...named.privacy, access }, rules: [...rules, { id: "official", kind: "select", from: { role: id }, explain: `The newest form from the role "${label}" counts as the official result.` }] };
}
export const setMay = (t: Template, id: string, permission: string, on: boolean): Template => { const list = t.privacy?.access || [], had = list.find(a => a.role === id) ?? { role: id, may: ["fill-form"] }, next = { ...had, may: on ? [...new Set([...had.may, permission])] : had.may.filter(p => p !== permission), ...(on && had.whenAllowed ? { whenAllowed: had.whenAllowed.filter(p => p !== permission) } : {}) }; return { ...t, privacy: { ...t.privacy, access: list.some(a => a.role === id) ? list.map(a => (a.role === id ? next : a)) : [...list, next] } }; };

// ---------- Questions ----------
export const KINDS = ["text", "scale", "many", "number", "date"] as const;
export type Kind = (typeof KINDS)[number];
export const kindOf = (i: Item): Kind => (i.type === "text" || i.type === "many" || i.type === "number" || i.type === "date" ? i.type : "scale");
export const inOrder = (t: Template): Item[] => [...(t.items || [])].map((i, n) => [i, i.order ?? n + 1, n] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
const numbered = (list: Item[]) => list.map((i, n) => ({ ...i, order: n + 1 }));
// Ready-made choices, the everyday ones first.
export const READY: Record<string, { label: string; options: Option[] }> = {
  "yes-no": { label: "Yes or no", options: [{ value: "yes", label: "Yes", points: 1 }, { value: "no", label: "No", points: 0 }] },
  "yes-partly-no": { label: "Yes, partly, no", options: [{ value: "yes", label: "Yes", points: 2 }, { value: "partly", label: "Partly", points: 1 }, { value: "no", label: "No", points: 0 }] },
  "good-to-poor": { label: "From very good to poor", options: [{ value: "4", label: "Very good", points: 4 }, { value: "3", label: "Good", points: 3 }, { value: "2", label: "Not so good", points: 2 }, { value: "1", label: "Poor", points: 1 }] },
  "agree": { label: "Agree or disagree", options: [{ value: "5", label: "Strongly agree", points: 5 }, { value: "4", label: "Agree", points: 4 }, { value: "3", label: "In between", points: 3 }, { value: "2", label: "Disagree", points: 2 }, { value: "1", label: "Strongly disagree", points: 1 }] },
  "one-to-four": { label: "Compared with a standard: exceeds, meets, partly, doesn't meet", options: [{ value: "4", label: "Exceeds", points: 4 }, { value: "3", label: "Meets", points: 3 }, { value: "2", label: "Partly meets", points: 2 }, { value: "1", label: "Doesn't meet", points: 1 }] },
};
// What a rating starts with. Two sides look at the same thing with one standard. Everybody else starts simple.
export const firstChoices = (t: Template): string => (whoOf(t) === "sides" ? "one-to-four" : "good-to-poor");
export function useScale(t: Template, ready: string): [Template, string] {
  const have = (t.scales || []).find(s => s.id === ready);
  return have ? [t, ready] : [{ ...t, scales: [...(t.scales || []), { id: ready, options: READY[ready]!.options }] }, ready];
}
export function newScale(t: Template): [Template, string] { const id = freshId("choices", (t.scales || []).map(s => s.id)); return [{ ...t, scales: [...(t.scales || []), { id, options: [{ value: "a", label: "First choice" }, { value: "b", label: "Second choice" }] }] }, id]; }
export const scaleName = (s: Scale): string => (s.id in READY && JSON.stringify(s.options) === JSON.stringify(READY[s.id]!.options) ? READY[s.id]!.label : s.options.map(o => o.label ?? String(o.value)).join(", "));
export const setScale = (t: Template, id: string, options: Option[]): Template => ({ ...t, scales: (t.scales || []).map(s => (s.id === id ? { ...s, options } : s)) });

export function addQuestions(t: Template, list: { text: string; kind?: Kind; scale?: string; section?: string }[]): Template {
  if (!t.scales?.length) { if (list.some(q => q.kind === "many" && !q.scale)) [t] = newScale(t); else if (list.some(q => q.kind === "scale" && !q.scale)) [t] = useScale(t, firstChoices(t)); }
  const taken = (t.items || []).map(i => i.id), next = () => { let n = taken.length + 1; while (taken.includes(`Q${n}`)) n++; taken.push(`Q${n}`); return `Q${n}`; }, first = t.scales?.find(s => s.default)?.id ?? t.scales?.[0]?.id;
  return { ...t, items: numbered([...inOrder(t), ...list.map((q): Item => { const kind = q.kind ?? "text", scale = q.scale ?? first; return { id: next(), text: q.text, ...(kind === "scale" && scale ? { type: "rating", scale } : { type: kind === "scale" ? "text" : kind, ...(kind === "many" && scale ? { scale } : {}) }), ...(q.section ? { section: q.section } : t.sections?.length ? { section: t.sections.at(-1)!.id } : {}) }; })]) };
}
export const changeQuestion = (t: Template, id: string, change: (i: Item) => Item): Template => ({ ...t, items: (t.items || []).map(i => (i.id === id ? change(i) : i)) });
export function setKind(t: Template, id: string, kind: Kind, scale?: string): Template {
  let next = t, use = scale ?? (t.items || []).find(i => i.id === id)?.scale;
  if (kind === "scale" || kind === "many") { if (!use || !(t.scales || []).some(s => s.id === use)) { const ready = kind === "many" ? null : (t.scales || [])[0]?.id ?? firstChoices(t); [next, use] = ready ? (ready in READY ? useScale(t, ready) : [t, ready]) : newScale(t); } }
  const was = (t.items || []).find(i => i.id === id)?.scale, done = (x: Template): Template => (was && was !== use && was.startsWith("choices") && !(x.items || []).some(i => i.scale === was) ? tidyNotes({ ...x, scales: (x.scales || []).filter(s => s.id !== was) }) : x); // a list of choices nobody uses any more only gets in the way
  return done(tidyConditions(changeQuestion(next, id, i => ({ ...without(i, "unit", "min", "max", "scale", "anchors"), type: kind === "scale" ? "rating" : kind, ...(kind === "scale" || kind === "many" ? { scale: use! } : {}) }))));
}
export function removeQuestion(t: Template, id: string): Template {
  return tidyConditions({ ...t, items: numbered(inOrder(t).filter(i => i.id !== id)), ...(t.measures ? { measures: t.measures.map(m => (m.items ? { ...m, items: m.items.filter(x => x !== id) } : m)) } : {}) });
}
export function copyQuestion(t: Template, id: string): Template { const list = inOrder(t), at = list.findIndex(i => i.id === id), copy = { ...structuredClone(list[at]!), id: freshId(`${id}-copy`, list.map(i => i.id)) }; list.splice(at + 1, 0, copy); return { ...t, items: numbered(list) }; }
export function moveQuestion(t: Template, id: string, to: number): Template { const list = inOrder(t), at = list.findIndex(i => i.id === id), [one] = list.splice(at, 1); list.splice(Math.max(0, Math.min(list.length, to)), 0, one!); return { ...t, items: numbered(list) }; }
// A condition that points at a question or an answer that is gone would close the question for good. So it goes too.
export function tidyConditions(t: Template): Template {
  const items = new Map((t.items || []).map(i => [i.id, i])), ok = (a: any): boolean => { if (!a) return true; if (a.question) { const lead = items.get(a.question); if (!lead || lead.type === "text" || lead.type === "date") return false; const values = scaleOf(t, lead)?.options.map(o => String(o.value)), used = [a.answer?.eq, a.answer?.not, ...(a.answer?.in || [])].filter(v => v !== undefined); if (values && !used.every(v => values.includes(String(v)))) return false; } return [...(a.all || []), ...(a.any || [])].every(ok); };
  return tidyNotes({ ...t, items: (t.items || []).map(i => (ok(i.askWhen) ? i : without(i, "askWhen"))) });
}
// The same for "these answers need a short note": an answer that no longer exists needs none.
function tidyNotes(t: Template): Template { const values = new Set((t.scales || []).flatMap(s => s.options.map(o => String(o.value)))), now = noteFrom(t), left = now.filter(v => values.has(v)); return left.length === now.length ? t : setNoteFrom(t, left); }

// ---------- Sections and scores ----------
export function addSection(t: Template, name: string): Template { const list = t.sections || [], id = idFor(name, list.map(s => s.id), "part"), first = !list.length, s = { id, name, order: list.length + 1 } as Section; return evenIfScored({ ...t, sections: [...list, s], ...(first ? { items: (t.items || []).map(i => ({ ...i, section: id })) } : {}) }); }
export function removeSection(t: Template, id: string): Template { const left = (t.sections || []).filter(s => s.id !== id), to = left[0]?.id; return evenIfScored({ ...t, sections: left, items: (t.items || []).map(i => (i.section === id ? (to ? { ...i, section: to } : without(i, "section")) : i)), ...(t.content ? { content: t.content.filter(c => c.section !== id) } : {}), ...(left.length ? {} : { rules: keepRules(t, isScoreRule) }) }); }
export const isScored = (t: Template) => (t.rules || []).some(r => r.kind === "band" && r.enabled !== false && (r.appliesTo || []).includes("overall"));
const isScoreRule = (r: Rule) => (r.kind === "band" && (r.appliesTo || []).includes("overall")) || r.kind === "cap" || (r.kind === "sort" && r.target === "fixes");
export const evenWeights = (t: Template): Template => { const n = t.sections?.length ?? 0, each = Math.floor(100 / (n || 1)); return { ...t, sections: (t.sections || []).map((s, i) => ({ ...s, weight: i === 0 ? 100 - each * (n - 1) : each })) }; };
const evenIfScored = (t: Template) => (isScored(t) ? evenWeights(t) : t);
const ONE_PART = "All questions";
export function setScored(t: Template, on: boolean): Template {
  if (!on) { const off = { ...t, rules: keepRules(t, isScoreRule), ...(t.sections ? { sections: t.sections.map(s => without(s, "weight")) as Section[] } : {}) }; return off.sections?.length === 1 && off.sections[0]!.name === ONE_PART ? removeSection(off, off.sections[0]!.id) : off; } // the section that turning it on made, goes with it
  const withPart = t.sections?.length ? t : addSection(t, ONE_PART), placed = { ...withPart, items: (withPart.items || []).map(i => (i.section ? i : { ...i, section: withPart.sections![0]!.id })) };
  return evenWeights({ ...placed, rules: [...keepRules(placed, isScoreRule), { id: "levels", kind: "band", appliesTo: ["overall"], explain: "The total score decides the level.", bands: [{ band: "green", from: 80 }, { band: "yellow", from: 50 }, { band: "red", below: 50 }] },
    { id: "first-fixes", kind: "sort", target: "fixes", explain: "Must-haves come first, then what costs the most points.", where: { answer: { not: topAnswer(placed) } }, keys: [{ field: "mustHave", order: "true-first" }, { field: "pointsLost", order: "desc" }, { field: "order", order: "asc" }], keepTop: 5 }] });
}
const topAnswer = (t: Template) => { const o = (t.scales || []).flatMap(s => s.options).filter(x => x.points !== undefined).sort((a, b) => b.points! - a.points!)[0]; return o?.value ?? "4"; };
export const levelsOf = (t: Template) => { const r = (t.rules || []).find(x => x.kind === "band" && (x.appliesTo || []).includes("overall")); return r?.kind === "band" ? r.bands : []; };
export function setLevels(t: Template, bands: { band: string; from?: number; below?: number }[]): Template {
  const old = levelsOf(t), fixed = bands.map((b, i) => (i === bands.length - 1 ? { band: b.band, below: bands.at(-2)?.from ?? 0 } : { band: b.band, from: b.from ?? 0 })), renamed = new Map(old.map((b, i) => [b.band, fixed[i]?.band ?? b.band]));
  return { ...t, rules: (t.rules || []).map(r => (r.kind === "band" && (r.appliesTo || []).includes("overall") ? { ...r, bands: fixed } : r.kind === "cap" ? { ...r, then: { bestBand: renamed.get(r.then.bestBand) ?? r.then.bestBand }, when: { any: { ...r.when.any, ...(r.when.any.band ? { band: renamed.get(r.when.any.band) ?? r.when.any.band } : {}) } } } : r)), ...(t.content ? { content: t.content.map(c => (typeof c.forLevel === "string" ? { ...c, forLevel: renamed.get(c.forLevel) ?? c.forLevel } : c)) } : {}) };
}
export const holdsBack = (t: Template) => (t.rules || []).some(r => r.kind === "cap" && r.when.any.item?.mustHave === true);
export const setHoldsBack = (t: Template, on: boolean): Template => ({ ...t, rules: [...keepRules(t, r => r.kind === "cap" && r.when.any.item?.mustHave === true), ...(on ? [{ id: freshId("must-haves", (t.rules || []).map(r => r.id)), kind: "cap" as const, explain: "While a must-have isn't fully in place, the result can't reach the best level.", when: { any: { item: { mustHave: true }, answer: { not: topAnswer(t) } } }, then: { bestBand: levelsOf(t)[1]?.band ?? levelsOf(t)[0]?.band ?? "" } }] : [])] });

// ---------- Notes, order, observers ----------
// The order of what to talk about first. PACT's own order counts until an owner moves something (decision D22).
export const orderNow = (t: Template) => [...(orderOf(t)?.tiers ?? [])].sort((a, b) => a.tier - b.tier);
export function moveTier(t: Template, from: number, to: number, labels: string[]): Template {
  const order = orderOf(t), list = orderNow(t).map((x, i) => ({ ...x, label: x.label ?? (t.rules?.some(r => r.kind === "tier") ? describe(x.when) : labels[i] ?? describe(x.when)) })), [one] = list.splice(from, 1), old = (t.rules || []).find(r => r.kind === "tier");
  if (!order || !one) return t;
  list.splice(to, 0, one); const tiers = list.map((x, i) => ({ ...x, tier: i + 1 })), explain = `What to talk about first, in this order: ${tiers.map((x, i) => `${i + 1}. ${x.label || describe(x.when)}`).join("; ")}.`;
  return { ...t, rules: old ? (t.rules || []).map(r => (r === old ? { ...old, explain, tiers } as Rule : r)) : [...(t.rules || []), { id: "what-comes-first", kind: "tier", scope: "item", explain, tiers, ties: order.ties } as Rule] };
}
export const noteFrom = (t: Template): string[] => { const r = (t.rules || []).find(x => x.kind === "require" && x.id === "notes"); return r?.kind === "require" ? r.cases.flatMap(c => c.when.answer.in ?? (c.when.answer.eq !== undefined ? [c.when.answer.eq] : [])).map(String) : []; };
export const setNoteFrom = (t: Template, values: (string | number)[]): Template => ({ ...t, rules: [...keepRules(t, r => r.kind === "require" && r.id === "notes"), ...(values.length ? [{ id: "notes", kind: "require" as const, explain: "These answers need a short note, so the other person understands them.", cases: [{ when: { answer: { in: values } }, then: { need: "a short reason" } }] }] : [])] });
export const setCollection = (t: Template, more: object): Template => ({ ...t, collection: without({ ...t.collection, ...more }, ...Object.entries(more).filter(([, v]) => v === undefined).map(([k]) => k)) });
export function setContent(t: Template, id: string, type: string, text: string, more: object = {}): Template { const rest = (t.content || []).filter(c => c.id !== id); return { ...t, content: text.trim() ? [...rest, { id, type, text, ...more }] : rest }; }

// ---------- Two people, and versions ----------
const isList = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.length > 0 && v.every(x => x && typeof x === "object" && typeof (x as { id?: unknown }).id === "string"), isGroup = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v), text = (v: unknown) => JSON.stringify(v);
export interface Clash { at: string; mine: unknown; theirs: unknown }
// Puts two people's changes together. Where both changed the same thing, theirs stays for now, and both are shown so a person can choose.
export function together(base: unknown, mine: unknown, theirs: unknown, at: string[] = [], clashes: Clash[] = []): { value: unknown; clashes: Clash[] } {
  if (text(mine) === text(theirs) || text(mine) === text(base)) return { value: theirs, clashes };
  if (text(theirs) === text(base)) return { value: mine, clashes };
  if (isGroup(mine) && isGroup(theirs)) { const b = isGroup(base) ? base : {}, out: Record<string, unknown> = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const { value } = together(b[k], mine[k], theirs[k], [...at, k], clashes); if (value !== undefined) out[k] = value; } return { value: out, clashes }; }
  if ((isList(mine) || isList(theirs)) && Array.isArray(mine) && Array.isArray(theirs)) {
    const get = (l: unknown, id: string) => (Array.isArray(l) ? (l as { id: string }[]).find(x => x.id === id) : undefined), order = [...new Set([...(theirs as { id: string }[]).map(x => x.id), ...(mine as { id: string }[]).map(x => x.id)])];
    return { value: order.flatMap(id => { const { value } = together(get(base, id), get(mine, id), get(theirs, id), [...at, id], clashes); return value === undefined ? [] : [value]; }), clashes };
  }
  if (at.at(-1) !== "order") clashes.push({ at: at.join(" > "), mine, theirs });
  return { value: theirs, clashes };
}
// Two people who each add something at the same moment can get the same id for different things. Mine then gets another one, with everything that points to it.
export function apart(base: Template | null, mine: Template, theirs: Template): Template {
  let out = mine;
  for (const list of ["items", "scales", "sections"] as const) for (const one of (out[list] ?? []) as { id: string }[]) {
    const other = ((theirs[list] ?? []) as { id: string }[]).find(x => x.id === one.id); if (!other || ((base?.[list] ?? []) as { id: string }[]).some(x => x.id === one.id) || text(other) === text(one)) continue;
    const id = freshId(`${one.id}-b`, [...((out[list] ?? []) as { id: string }[]), ...((theirs[list] ?? []) as { id: string }[])].map(x => x.id)), to = (v: string | undefined) => (v === one.id ? id : v), waits = (a: any): any => a && { ...a, ...(a.question ? { question: to(a.question) } : {}), ...(a.all ? { all: a.all.map(waits) } : {}), ...(a.any ? { any: a.any.map(waits) } : {}) };
    out = { ...out, [list]: ((out[list] ?? []) as { id: string }[]).map(x => (x.id === one.id ? { ...x, id } : x)) } as Template;
    if (list === "items") out = { ...out, items: (out.items ?? []).map(i => (i.askWhen ? { ...i, askWhen: waits(i.askWhen) } : i)), ...(out.measures ? { measures: out.measures.map(m => (m.items ? { ...m, items: m.items.map(x => to(x)!) } : m)) } : {}) };
    else out = { ...out, items: (out.items ?? []).map(i => (list === "scales" ? (i.scale === one.id ? { ...i, scale: id } : i) : i.section === one.id ? { ...i, section: id } : i)), ...(list === "sections" && out.content ? { content: out.content.map(x => (x.section === one.id ? { ...x, section: id } : x)) } : {}) };
  }
  return out;
}
// The version number moves on when somebody publishes. That is never something two people disagree about.
export function mergeTemplates(base: Template | null, mine: Template, theirs: Template): { value: Template; clashes: Clash[] } { const own = apart(base, mine, theirs), { value, clashes } = together(base ?? {}, { ...own, version: theirs.version }, theirs), t = value as Template; return { value: t.items ? { ...t, items: inOrder(t).map((i, n) => (i.order === undefined ? i : { ...i, order: n + 1 })) } : t, clashes }; }
export function put(t: Template, at: string, value: unknown): Template {
  const go = (v: unknown, [k, ...rest]: string[]): unknown => { if (k === undefined) return value; if (Array.isArray(v)) return v.some(x => x.id === k) ? v.map(x => (x.id === k ? go(x, rest) : x)).filter(x => x !== undefined) : rest.length ? v : [...v, value]; const o = { ...(v as object) } as Record<string, unknown>, next = go(o[k], rest); if (next === undefined) delete o[k]; else o[k] = next; return o; };
  return go(t, at.split(" > ")) as Template;
}
const parts = (v: string) => v.split(".").map(Number) as [number, number, number], higher = (a: string, b: string) => { const x = parts(a), y = parts(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
export function nextVersion(published: Template, draft: Template, all: string[]): { version: string; meaning: boolean } { const top = [...all, published.version].sort(higher).at(-1)!, [a, b, c] = parts(top), meaning = whatChanged(published, draft).some(x => x.kind === "meaning"); const same = parts(published.version)[0] === a && parts(published.version)[1] === b; return { version: meaning || !same ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`, meaning }; }

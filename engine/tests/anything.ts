// Makes up projects nobody has a template for: random words in several alphabets, and a random choice of every setting.
// The same seed always makes the same project.
import { scaleOf } from "../src/index.ts";
import type { Given, Item, Rule, Template } from "../src/index.ts";

export function dice(seed: number) {
  let s = seed | 0;
  const next = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const upTo = (n: number) => Math.floor(next() * (n + 1)), pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!, chance = (p: number) => next() < p;
  return { upTo, pick, chance, some: <T>(list: T[]) => list.filter(() => chance(0.5)), many: <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i)) };
}
const SOUNDS = [["ba", "ko", "ri", "tu", "ne", "sha", "vo", "mi"], ["пи", "ко", "ла", "жу"], ["さ", "く", "ら", "の"], ["ña", "é", "ü", "ø"], ["مر", "حب", "ال"], ["🐝", "🎻", "x"]];

export function makeProject(seed: number): Template {
  const d = dice(seed), { upTo, pick, chance, many, some } = d, sounds = pick(SOUNDS);
  const word = () => many(2 + upTo(2), () => pick(sounds)).join("") + upTo(999), phrase = () => many(2 + upTo(5), word).join(" ") + pick(["?", ".", " <b>&\"'"]);
  const list = (n: number, prefix: string) => many(n, i => ({ id: `${prefix}${i}-${pick(sounds)}`, label: phrase() }));
  const teams = list(upTo(4), "t"), anonymous = chance(0.25), scored = chance(0.6), compares = !anonymous && chance(0.5);
  const roles = list(compares ? 2 + upTo(4) : upTo(5), "r").map(r => ({ ...r, ...(teams.length && chance(0.7) ? { team: pick(teams).id } : {}), givesName: !anonymous && chance(0.5) }));
  const sides = compares ? many(2 + upTo(2), i => ({ id: `s${i}`, label: phrase(), role: roles[i % roles.length]!.id })) : [];
  const stages = list(upTo(3), "g"), scopes = list(upTo(3), "c"), sections = many(scored ? 1 + upTo(5) : upTo(3), i => ({ id: `z${i}`, name: phrase(), weight: 0 }));
  const scales = many(1 + upTo(2), i => ({ id: `k${i}`, ...(i === 0 && chance(0.6) ? { default: true } : {}), options: [...many(2 + upTo(4), n => ({ value: compares ? String(n + 1) : `v${n}-${pick(sounds)}`, label: phrase(), ...(scored || compares ? { points: n + (compares ? 1 : 0) } : {}) })), ...(chance(0.5) ? [{ value: "?", label: phrase(), missing: pick(["not_sure", "not_applicable", "not_observed"]) }] : [])] }));
  const items = many(1 + upTo(14), (i): Item => {
    const type = i < sections.length ? "rating" : pick(["rating", "rating", "choice", "many", "text", "number", "date"]);
    return { id: `q${i}${pick(["", "-", "."])}${pick(sounds)}`, text: phrase(), type, order: i + 1, ...(["rating", "choice", "many"].includes(type) ? { scale: pick(scales).id } : {}), ...(sections.length ? { section: sections[i < sections.length ? i : upTo(sections.length - 1)]!.id } : {}),
      ...(teams.length && chance(0.6) ? { team: pick(teams).id } : {}), ...(type === "number" && chance(0.5) ? { min: 0, max: 10, unit: word() } : {}), mustHave: chance(0.2), critical: chance(0.2), optional: chance(0.2), fix: phrase(),
      ...(stages.length && i >= sections.length && chance(0.3) ? { hiddenAt: [pick(stages).id] } : {}), ...(stages.length && chance(0.2) ? { textAt: { [pick(stages).id]: phrase() } } : {}), ...(scopes.length && i >= sections.length && chance(0.3) ? { scopes: [pick(scopes).id] } : {}) };
  });
  const rules: Rule[] = [], levels = many(2 + upTo(3), i => `l${i}-${pick(sounds)}`), marks = levels.slice(0, -1).map((_, i) => 90 - i * 18);
  if (scored) {
    let left = 100; sections.forEach((s, i) => { s.weight = i === sections.length - 1 ? left : 1 + upTo(Math.min(20, left - sections.length)); left -= s.weight; });
    rules.push({ id: "levels", kind: "band", appliesTo: ["overall"], explain: phrase(), bands: levels.map((band, i) => (i < marks.length ? { band, from: marks[i]! } : { band, below: marks.at(-1)! })) });
    if (chance(0.6)) rules.push({ id: "hold", kind: "cap", explain: phrase(), when: { any: { item: { mustHave: true }, answer: { not: scales[0]!.options[0]!.value } } }, then: { bestBand: pick(levels) } });
    if (chance(0.6)) rules.push({ id: "group", kind: "cap", explain: phrase(), when: { any: { measure: pick(["team", "section"]), band: pick(levels) } }, then: { bestBand: pick(levels) } });
    if (chance(0.7)) rules.push({ id: "fixes", kind: "sort", target: "fixes", explain: phrase(), where: { answer: { not: scales[0]!.options.at(-1)!.value } }, keys: [{ field: "mustHave", order: "true-first" }, { field: "pointsLost", order: "desc" }, { field: "order", order: "asc" }] });
  } else for (const s of sections) delete (s as { weight?: number }).weight;
  const named = roles.filter(r => r.givesName);
  if (named.length && chance(0.8)) rules.push({ id: "official", kind: "select", from: { role: pick(named).id }, explain: phrase() });
  if (compares) rules.push({ id: "gaps", kind: "gap", between: "perspectives", explain: phrase(), levels: [0, 1, 2].map(gap => ({ gap, finding: phrase() })) });
  const free = roles.map(r => r.id), reports = many(roles.length ? upTo(3) : 0, i => ({ id: `p${i}`, type: "team-report", team: teams.length ? pick(teams).id : "", roles: free.splice(0, 1 + upTo(1)), column: word() })).filter(r => r.team && r.roles.length);
  // Some questions open only after a certain earlier answer.
  items.forEach((item, i) => {
    const leads = items.slice(0, i).filter(x => ["rating", "choice", "many", "number"].includes(x.type!));
    if (i < sections.length || !leads.length || !chance(0.25)) return;
    const lead = pick(leads), values = scales.find(s => s.id === lead.scale)?.options.map(o => o.value) || [], one = { question: lead.id, answer: lead.type === "number" ? { gte: 1 + upTo(8) } : chance(0.7) ? { eq: pick(values) } : { not: pick(values) } }, second = leads.find(x => x !== lead && x.type !== "number");
    item.askWhen = second && chance(0.3) ? { any: [one, { question: second.id, answer: { eq: scales.find(s => s.id === second.scale)!.options[0]!.value } }] } : one;
  });
  return {
    schema: "pact-template/0.3", id: `any-${seed}`, version: "1.0.0", identity: { name: phrase(), purpose: phrase() }, terms: { [word()]: word() },
    ...(roles.length || teams.length ? { organization: { teams, roles, perspectives: sides } } : {}),
    privacy: { minGroup: 2 + upTo(6), ...(anonymous ? { anonymous: true, matchAcrossRounds: false } : {}), access: roles.map(r => ({ role: r.id, may: ["fill-form", ...some(["own-result", "totals", "team-reports"])] })) },
    stages, scales, sections, items, rules, reports, collection: { scopes, ...(compares ? { release: { by: roles[0]!.id, when: "manual" } } : {}) },
    ...(compares ? { comparison: { direction: { value: sides[1]!.id, minus: sides[0]!.id }, alwaysVisible: ["critical"] } } : {}), content: chance(0.5) ? [{ id: "hello", type: "intro", text: phrase() }] : [],
  } as Template;
}

// Fills in a form the way some person might, with gaps.
export function fillIn(kit: Template, seed: number, items: Item[], gaps = 0.15): Given {
  const d = dice(seed), out: Given = {};
  for (const i of items) {
    if (d.chance(gaps)) { if (d.chance(0.3)) out[i.id] = { missing: "skipped" }; continue; }
    const values = scaleOf(kit, i)?.options.map(o => o.value) || []; // a question without its own scale uses the project's default
    out[i.id] = i.type === "text" ? `${d.pick(["yes", "no", "だ", "'; DROP TABLE x;--"])} ${d.upTo(99)}` : i.type === "number" ? d.upTo(10) : i.type === "date" ? `2026-0${1 + d.upTo(8)}-1${d.upTo(9)}` : i.type === "many" ? d.some(values) : d.pick(values);
  }
  return out;
}

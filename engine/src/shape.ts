// The shared shape of a template, as data: every setting PACT knows, and what kind of value it takes.
// A setting that is not in this list is refused, so a spelling mistake can never quietly change a result.
// Change it together with docs/v3/phase-1/SPEC-template.md and docs/v3/MODULARITY.md.
import { COUNTABLE } from "./cards.ts";
import { PERMISSIONS } from "./permissions.ts";

export interface Problem { at: string; message: string }
type Shape =
  | { is: "text" | "words" | "number" | "whole" | "yes-no" | "free" }
  | { is: "one-of"; options: string[] }
  | { is: "list"; of: Shape; most?: number }
  | { is: "map"; of: Shape }
  | { is: "either"; shapes: Shape[] }
  | { is: "group"; fields: Record<string, Shape>; needs: string[] }
  | { is: "rule" };

const text: Shape = { is: "text" }, words: Shape = { is: "words" }, number: Shape = { is: "number" }, whole: Shape = { is: "whole" }, yes: Shape = { is: "yes-no" }, free: Shape = { is: "free" };
const oneOf = (...options: string[]): Shape => ({ is: "one-of", options }), list = (of: Shape): Shape => ({ is: "list", of }), map = (of: Shape): Shape => ({ is: "map", of }), either = (...shapes: Shape[]): Shape => ({ is: "either", shapes });
// A name that ends in "!" is needed. The rest may be left out.
function group(fields: Record<string, Shape>): Shape {
  const names = Object.keys(fields);
  return { is: "group", fields: Object.fromEntries(names.map(n => [n.replace("!", ""), fields[n]!])), needs: names.filter(n => n.endsWith("!")).map(n => n.slice(0, -1)) };
}

export const MISSING_REASONS = ["not_sure", "skipped", "unanswered", "not_observed", "not_applicable", "hidden"];
export const FORMATS = ["pact-template/0.3", "pact-template/0.2-draft"];

const item: Record<string, Shape> = {
  "id!": words, "text!": words, order: number, title: text, section: text, team: text, type: oneOf("text", "rating", "choice"), scale: text, optional: yes, scored: yes, shared: yes, critical: yes, mustHave: yes,
  fix: text, fixAt: map(text), textAt: map(text), hiddenAt: list(text), meters: list(text), scopes: list(text), perspectives: list(text), anchors: map(text),
};
const value = either(text, number), test = group({ eq: value, not: value, in: list(value), gte: number, lte: number, gt: number, lt: number });
const flags = group({ critical: yes, mustHave: yes, shared: yes, optional: yes, scored: yes, section: text, team: text, type: text });
const when: { is: "group"; fields: Record<string, Shape>; needs: string[] } = { is: "group", needs: [], fields: { item: flags, anyPerspective: group({ "answer!": test }), allPerspectives: group({ "answer!": test }), gap: test, score: test, validResponses: test } };
when.fields.all = when.fields.any = list(when);
const answerIs = group({ "answer!": test });

const rule = { "id!": words, "kind!": text, enabled: yes, explain: text, status: text, replaces: text };
const levels = list(group({ "gap!": number, "finding!": words }));
export const RULES: Record<string, Shape> = {
  band: group({ ...rule, appliesTo: list(text), "bands!": list(group({ "band!": words, from: number, below: number })), useUnrounded: yes }),
  cap: group({ ...rule, measure: text, "when!": group({ "any!": group({ item: flags, answer: test, measure: oneOf("team", "section"), band: text }) }), "then!": group({ "bestBand!": text }) }),
  select: group({ ...rule, "from!": group({ "role!": text }), pick: oneOf("newest"), then: group({ official: yes }) }),
  sort: group({ ...rule, target: oneOf("fixes"), "where!": answerIs, "keys!": list(group({ "field!": oneOf("mustHave", "pointsLost", "order"), "order!": oneOf("asc", "desc", "true-first"), onlyWhen: group({ mustHave: yes }) })), keepTop: whole }),
  tier: group({ ...rule, scope: oneOf("item"), "tiers!": list(group({ "tier!": whole, label: words, "when!": when })), "ties!": list(group({ "field!": text, "order!": oneOf("asc", "desc") })), unranked: group({ fromRule: text, findings: list(text) }), keepAllReasons: yes }),
  flag: group({ ...rule, "scope!": oneOf("item", "section"), by: oneOf("any-perspective"), when, where: when, then: group({ "finding!": words, recommend: text, autoAssign: yes }), cases: list(group({ "when!": answerIs, "then!": group({ "response!": words }) })) }),
  gap: group({ ...rule, "between!": oneOf("perspectives", "groups"), size: text, unit: text, "levels!": levels, missing: list(group({ "pair!": list(text), "finding!": words })), checkFirst: list(text) }),
  require: group({ ...rule, appliesTo: list(text), "cases!": list(group({ "when!": answerIs, "then!": group({ "need!": words, optional: yes, requiredWhen: group({ "item!": flags }) }) })) }),
  suppress: group({ ...rule, minimum: whole }),
};

const labeled = group({ "id!": words, "label!": words }), steps = list(either(number, text));
export const TEMPLATE: Shape = group({
  "schema!": text, "id!": words, "version!": text, status: text, note: text,
  identity: group({ "name!": words, purpose: text, disclaimer: text }),
  terms: map(text),
  organization: group({
    teams: list(labeled), roles: list(group({ "id!": words, "label!": words, team: text, givesName: yes })),
    perspectives: list(group({ "id!": words, "label!": words, "role!": text, form: text, direction: text, evidencePrompt: text })),
  }),
  privacy: group({
    anonymous: yes, matchAcrossRounds: yes, minGroup: number, minGroupStatus: text, notesStayOnDevice: yes, staffTallyMinimum: number, combineLoneStaff: yes, hideLastLoneResponse: yes,
    access: list(group({ "role!": text, sees: text, "may!": list(oneOf(...Object.keys(PERMISSIONS))), whenAllowed: list(oneOf(...Object.keys(PERMISSIONS))) })),
  }),
  stages: list(group({ "id!": words, "label!": words, hidesItemsMarkedHidden: yes, usesAltWording: yes, scoredAs: text })),
  scales: list(group({ "id!": words, default: yes, "options!": list(group({ "value!": value, "label!": words, points: number, meaning: text, missing: oneOf(...MISSING_REASONS), countsAs: text })) })),
  sections: list(group({ "id!": words, "name!": words, order: number, weight: number })),
  items: list(group(item)),
  forms: list(group({ "id!": words, perspective: text, title: text, summaryFields: list(text) })),
  collection: group({
    rounds: group({ modes: list(oneOf("one-time", "recurring")) }), sequence: list(text), lockOnSubmit: yes, blindUntilRelease: yes, scopeSetBy: text, scopeShownTo: list(text), hideOutOfScopeItems: yes, keepRecordOfExcluded: yes, scopeMapStatus: text,
    invitation: group({ generateLink: yes, generateEmailDraft: yes, send: oneOf("manual") }), release: group({ "by!": text, when: oneOf("manual"), note: text }), drafts: group({ resume: text, roles: list(text) }),
    severalObservers: group({ allowed: yes, combine: oneOf("keep-separate", "newest", "mean-with-spread") }), supportRequests: group({ enabled: yes, from: list(text), types: list(text), tracked: yes, statuses: list(text) }),
    scopes: list(labeled), cadence: group({ setBy: text, recommended: text, completionTargets: yes }), unitFields: list(labeled),
  }),
  measures: list(group({ "id!": words, label: text, kind: oneOf("weighted", "percent", "over-time"), status: text, over: text, weightsFrom: text, max: number, per: text, items: list(text) })),
  rules: list({ is: "rule" }),
  comparison: group({ method: oneOf("one-to-one", "one-to-many", "group"), pairBy: list(text), items: text, numericOnly: yes, "direction!": group({ "value!": text, "minus!": text }), consensusRating: oneOf("none"), reviewerSelectsItems: yes, alwaysVisible: list(oneOf("critical", "mustHave", "supportRequests")) }),
  briefs: list(group({ "id!": words, label: text, nextStep: text, passFail: yes, outputs: list(group({ "type!": text, onlyWhen: text, source: text })), rules: list({ is: "rule" }) })),
  reports: list(group({
    "id!": words, "type!": oneOf("team-report", "work-queue"), label: text, team: text, roles: list(text), column: text, people: text, work: text,
    cards: list(group({ "id!": words, "label!": words, "counts!": group({ "of!": oneOf(...Object.keys(COUNTABLE)), where: group({ perspective: text, role: text, state: text, tier: whole }) }) })),
  })),
  actions: group({ owners: list(text), note: text, example: group({
    sources: list(group({ "type!": oneOf("import", "library", "own", "agent"), what: text })), milestones: list(group({ "after!": group({ "amount!": number, "unit!": text }), "task!": words })), presets: list(group({ "id!": words, "steps!": steps, "unit!": text })) }) }),
  content: list(group({
    "id!": words, "type!": oneOf("intro", "welcome", "process", "section-tip", "definitions", "starting-number", "value-calculator", "headline", "fix-prefix", "verbatim"),
    text: either(text, list(text)), forAnswer: value, forLevel: text, section: text, label: text, heading: text, points: list(group({ label: text, text })), steps: list(text), band: text, detailLabel: text,
    detail: list(group({ step: text, good: text, breaks: text })), items: list(group({ word: text, meaning: text })), ask: text, units: list(text), sources: list(text), rate: number, empty: text,
  })),
  modules: list(group({ "id!": words, enabled: yes, type: text, version: text, settings: free })),
});

const ONE: Record<string, string> = { items: "question", rules: "rule", scales: "answer scale", sections: "section", stages: "stage", roles: "role", teams: "team", perspectives: "side", forms: "form", measures: "measure", briefs: "brief", reports: "report", cards: "card", content: "text block", modules: "add-on", options: "choice", scopes: "scope", access: "access line", bands: "score level", tiers: "priority level" };
const isGroup = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nameOf = (v: unknown, n: number) => (isGroup(v) ? String(v.id ?? v.role ?? v.value ?? v.band ?? v.tier ?? n + 1) : String(n + 1));

function closest(wrong: string, known: string[]): string {
  const far = (a: string, b: string) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))); row = next; } return row[b.length]!; };
  const best = known.map(k => [far(wrong.slice(0, 40).toLowerCase(), k.toLowerCase()), k] as const).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(1, Math.floor(wrong.length / 3)) ? ` Did you mean "${best[1]}"?` : "";
}
const KIND = { text: "words", words: "words", number: "a number", whole: "a whole number", "yes-no": "true or false", free: "anything", list: "a list", map: "a group of settings", group: "a group of settings", rule: "a rule" };
const wanted = (s: Shape): string => (s.is === "one-of" ? `one of: ${s.options.join(", ")}` : s.is === "either" ? s.shapes.map(wanted).join(" or ") : KIND[s.is]);
const fits = (s: Shape, v: unknown): boolean => {
  switch (s.is) {
    case "text": return typeof v === "string";
    case "words": return typeof v === "string" && v.trim() !== "";
    case "number": return typeof v === "number" && Number.isFinite(v);
    case "whole": return Number.isInteger(v);
    case "yes-no": return typeof v === "boolean";
    case "one-of": return typeof v === "string" && s.options.includes(v);
    case "list": return Array.isArray(v);
    case "either": return s.shapes.some(x => fits(x, v));
    case "free": return true;
    default: return isGroup(v);
  }
};

// "unknown" problems leave the rest readable. "broken" ones mean the deeper checks can't be trusted yet.
export function checkShape(value: unknown, shape: Shape = TEMPLATE, path: string[] = [], place = ""): { unknown: Problem[]; broken: Problem[] } {
  const out = { unknown: [] as Problem[], broken: [] as Problem[] }, at = path.join(" > ") || "the file", inside = place ? ` in ${place}` : "";
  const take = (more: typeof out) => { out.unknown.push(...more.unknown); out.broken.push(...more.broken); };
  if (shape.is === "rule") {
    if (!isGroup(value)) { out.broken.push({ at, message: `Every rule must be a group of settings. Look${inside || " at the rules"}.` }); return out; }
    const known = typeof value.kind === "string" && Object.hasOwn(RULES, value.kind) ? RULES[value.kind] : undefined;
    if (value.kind !== undefined && !known) { out.unknown.push({ at, message: `PACT doesn't know how to run the rule "${nameOf(value, 0)}". Its kind must be one of: ${Object.keys(RULES).join(", ")}.` }); return out; }
    return checkShape(value, known || group({ "id!": words, "kind!": text }), path, place);
  }
  if (!fits(shape, value)) {
    const last = path.at(-1) ?? "The file", empty = shape.is === "words" && typeof value === "string";
    out.broken.push({ at, message: path.length ? `"${last}"${inside} ${empty ? "is empty" : `must be ${wanted(shape)}`}.` : "The file must be a group of settings." });
    return out;
  }
  if (shape.is === "either") return checkShape(value, shape.shapes.find(s => fits(s, value))!, path, place);
  if (shape.is === "list") (value as unknown[]).forEach((v, i) => { const one = ONE[path.at(-1) ?? ""], name = nameOf(v, i); take(checkShape(v, shape.of, [...path, name], one ? `${one} ${name}` : place)); });
  if (shape.is === "map") for (const [k, v] of Object.entries(value as object)) take(checkShape(v, shape.of, [...path, k], place));
  if (shape.is === "group") {
    const v = value as Record<string, unknown>, names = Object.keys(shape.fields);
    for (const k of Object.keys(v)) {
      if (!Object.hasOwn(shape.fields, k)) out.unknown.push({ at: [...path, k].join(" > "), message: `PACT doesn't recognize the setting "${k}"${inside}.${closest(k, names)}` });
      else take(checkShape(v[k], shape.fields[k]!, [...path, k], place || (path.length ? place : ONE[k] ? "" : k)));
    }
    for (const k of shape.needs) if (!Object.hasOwn(v, k)) out.broken.push({ at: [...path, k].join(" > "), message: `"${k}" is missing${inside}.` });
  }
  return out;
}

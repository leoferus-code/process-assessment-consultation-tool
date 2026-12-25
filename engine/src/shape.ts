// The shared shape of a template, as data: every setting PACT knows, and what kind of value it takes.
// A setting that is not in this list is refused, so a spelling mistake can never quietly change a result.
// Change it together with docs/v3/phase-1/SPEC-template.md and docs/v3/MODULARITY.md.
import { COUNTABLE } from "./cards.ts";
import { PERMISSIONS } from "./permissions.ts";
import { ANSWER_TYPES, MISSING_REASONS } from "./answers.ts";
import { Shapes } from "./shapes.ts";
import type { Shape } from "./shapes.ts";

const { text, words, number, whole, yes, free, oneOf, list, map, either, group } = Shapes;

export const FORMATS = ["pact-template/0.3", "pact-template/0.2-draft"];

const value = either(text, number), test = group({ eq: value, not: value, in: list(value), gte: number, lte: number, gt: number, lt: number });
// Which earlier answers open a question.
const ask: { is: "group"; fields: Record<string, Shape>; needs: string[] } = { is: "group", needs: [], fields: { question: words, answer: test } };
ask.fields.all = ask.fields.any = list(ask);
const item: Record<string, Shape> = {
  "id!": words, "text!": words, order: number, title: text, section: text, team: text, type: oneOf(...ANSWER_TYPES), unit: text, min: number, max: number, scale: text, optional: yes, scored: yes, shared: yes, critical: yes, mustHave: yes,
  fix: text, fixAt: map(text), textAt: map(text), hiddenAt: list(text), meters: list(text), scopes: list(text), perspectives: list(text), anchors: map(text), askWhen: ask,
};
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

// The cards a dashboard can hold. Each shows a result that is already safe to show.
export const CARDS = ["summary", "official", "sections", "teams", "fixes", "first", "gaps", "coverage", "totals", "themes", "brief", "rounds", "observers", "requests", "note"];
export const MEASURE: Shape = group({ "id!": words, label: text, kind: oneOf("weighted", "percent", "over-time"), status: text, over: text, weightsFrom: text, max: number, per: text, items: list(text) });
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
    invitation: group({ generateLink: yes, generateEmailDraft: yes, send: oneOf("manual"), requireSignIn: yes }), release: group({ "by!": text, when: oneOf("manual"), note: text }), drafts: group({ resume: text, roles: list(text) }),
    severalObservers: group({ allowed: yes, combine: oneOf("keep-separate", "newest", "mean-with-spread") }), supportRequests: group({ enabled: yes, from: list(text), types: list(text), tracked: yes, statuses: list(text) }),
    scopes: list(labeled), cadence: group({ setBy: text, recommended: text, completionTargets: yes }), unitFields: list(labeled),
  }),
  measures: list(MEASURE),
  rules: list({ is: "by-kind", kinds: RULES }),
  comparison: group({ method: oneOf("one-to-one", "one-to-many", "group"), pairBy: list(text), items: text, numericOnly: yes, "direction!": group({ "value!": text, "minus!": text }), consensusRating: oneOf("none"), observers: group({ minPeople: whole }), reviewerSelectsItems: yes, alwaysVisible: list(oneOf("critical", "mustHave", "supportRequests")) }),
  scaleMaps: list(group({ "id!": words, "fromVersion!": words, "fromScale!": words, "toScale!": words, "values!": map(value), "explain!": words })),
  briefs: list(group({ "id!": words, label: text, nextStep: text, passFail: yes, outputs: list(group({ "type!": text, onlyWhen: text, source: text })), rules: list({ is: "by-kind", kinds: RULES }) })),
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
  // Where the project's knowledge comes from. Explaining results with it comes later; for now it says what was used.
  sources: list(group({ "id!": words, "title!": words, kind: oneOf("policy", "procedure", "manual", "research", "best-practice", "process-map", "experience", "other"), date: text, status: oneOf("approved", "to-check"), link: text, note: text })),
  // How a dashboard is arranged. "for" lists the roles it was made for.
  layouts: list(group({ "id!": words, "label!": words, for: list(text), "cards!": list(group({ "id!": words, "type!": oneOf(...CARDS), size: oneOf("half", "full"), brief: text, by: text, text })) })),
  modules: list(group({ "id!": words, enabled: yes, type: oneOf("add-on"), version: text, settings: free })),
});

// A broken template is refused, in plain words, with the place to look. The subject is made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTemplate, countCards, mayDo, readTemplate, validateTemplate } from "../src/index.ts";
import type { Template } from "../src/index.ts";

const good = {
  schema: "pact-template/0.3", id: "bakery", version: "1.0.0", identity: { name: "Bakery check" }, privacy: { minGroup: 3, access: [{ role: "head", sees: "Everything.", may: ["fill-form", "comparisons", "totals"] }, { role: "baker", may: ["fill-form", "own-comparison"], whenAllowed: ["totals"] }] },
  organization: { teams: [{ id: "oven", label: "Oven" }], roles: [{ id: "head", label: "Head baker", team: "oven", givesName: true }, { id: "baker", label: "Baker" }, { id: "guest", label: "Guest" }], perspectives: [{ id: "seen", label: "Seen", role: "head" }, { id: "own", label: "Own view", role: "baker" }] },
  stages: [{ id: "new", label: "New" }], scales: [{ id: "three", default: true, options: [{ value: "1", label: "Low", points: 1 }, { value: "3", label: "High", points: 3 }, { value: "-", label: "Not seen", missing: "not_observed" }] }],
  sections: [{ id: "dough", name: "Dough", weight: 60 }, { id: "heat", name: "Heat", weight: 40 }],
  items: [{ id: "q1", text: "Is it risen?", section: "dough", team: "oven", mustHave: true }, { id: "q2", text: "Is it hot?", section: "heat", critical: true }],
  collection: { release: { by: "head", when: "manual" } }, comparison: { direction: { value: "own", minus: "seen" } },
  rules: [
    { id: "levels", kind: "band", appliesTo: ["overall"], bands: [{ band: "good", from: 70 }, { band: "fair", from: 40 }, { band: "poor", below: 40 }], explain: "Good from 70." },
    { id: "must", kind: "cap", when: { any: { item: { mustHave: true }, answer: { not: "3" } } }, then: { bestBand: "fair" }, explain: "A must-have holds it back." },
    { id: "order", kind: "tier", tiers: [{ tier: 1, label: "Critical", when: { all: [{ item: { critical: true } }, { anyPerspective: { answer: { eq: 1 } } }] } }], ties: [{ field: "gap", order: "desc" }, { field: "answer.seen", order: "asc" }], explain: "Critical first." },
  ],
  reports: [{ id: "queue", type: "work-queue", cards: [{ id: "drafts", label: "Drafts", counts: { of: "forms", where: { perspective: "own", state: "draft" } } }] }],
  content: [{ id: "hello", type: "intro", text: "Welcome." }],
};
type Any = Record<string, any>;
const broken = (change: (t: Any) => void) => { const t = structuredClone(good) as Any; change(t); return checkTemplate(t); };
const says = (name: string, change: (t: Any) => void, at: string, message: RegExp) => test(name, () => {
  const found = broken(change);
  assert(found.some(p => p.at === at && message.test(p.message)), JSON.stringify(found, null, 1));
});

test("The sound template has no problems", () => assert.deepEqual(checkTemplate(good), []));

says("A misspelled setting names the place and the likely word", t => { t.items[0].mustHav = true; }, "items > q1 > mustHav", /^PACT doesn't recognize the setting "mustHav" in question q1\. Did you mean "mustHave"\?$/);
says("A section of the template's own", t => { t.weather = {}; }, "weather", /^PACT doesn't recognize the setting "weather"\./);
says("Something missing", t => { delete t.items[1].text; }, "items > q2 > text", /^"text" is missing in question q2\.$/);
says("Something empty", t => { t.items[1].text = "  "; }, "items > q2 > text", /is empty/);
says("Words where a number belongs", t => { t.sections[0].weight = "60"; }, "sections > dough > weight", /must be a number/);
says("A word that isn't one of the choices", t => { t.privacy.access[0].may.push("everything"); }, "privacy > access > head > may > 4", /must be one of: fill-form/);
says("An unknown kind of rule", t => { t.rules[0].kind = "magic"; }, "rules > levels", /doesn't know how to run the rule "levels"/);
says("A rule with no explanation", t => { delete t.rules[0].explain; }, "rules > levels", /doesn't say, in plain words/);
says("Two questions with one id", t => { t.items[1].id = "q1"; }, "items > q1", /Two questions share the id "q1"/);
says("A section that doesn't exist", t => { t.items[0].section = "roof"; }, "items > q1 > section", /names a section that doesn't exist/);
says("Weights that don't add up", t => { t.sections[0].weight = 50; }, "sections", /add up to 90\. They must add up to 100/);
says("A weight on only some sections", t => { delete t.sections[0].weight; }, "sections", /Give every section one, or none/);
says("Levels with a hole", t => { t.rules[0].bands[2].below = 30; }, "rules > levels", /overlap or leave a hole/);
says("Levels in the wrong order", t => { t.rules[0].bands.reverse(); }, "rules > levels", /from best to worst/);
says("A limit to a level that isn't there", t => { t.rules[1].then.bestBand = "gold"; }, "rules > must", /"gold", which isn't one of the score levels/);
says("A rule that looks for an answer nobody can give", t => { t.rules[1].when.any.answer.not = "2"; }, "rules > must", /isn't on any answer scale/);
says("A misspelled condition can't quietly match nothing", t => { t.rules[2].tiers[0].when.all[0].item = { critcal: true }; }, "rules > order > tiers > 1 > when > all > 1 > item > critcal", /Did you mean "critical"/);
says("An empty condition can't quietly match everything", t => { t.rules[2].tiers[0].when = {}; }, "rules > order > 1", /would always be true/);
says("An unknown way to break ties", t => { t.rules[2].ties[1].field = "answer.nobody"; }, "rules > order", /breaks ties by/);
says("An official form from a role that gives no name", t => { t.rules.push({ id: "first", kind: "select", from: { role: "baker" }, explain: "Newest." }); }, "rules > first", /must stay in a group/);
says("A smallest group of 1", t => { t.privacy.minGroup = 1; }, "privacy > minGroup", /must be 2 or more/);
says("Switching off a safeguard", t => { t.privacy.combineLoneStaff = false; }, "privacy > combineLoneStaff", /can't switch it off/);
says("Anonymous, but matching people between rounds", t => { t.privacy.anonymous = true; t.privacy.matchAcrossRounds = true; }, "privacy > matchAcrossRounds", /can't be matched/);
says("Anonymous, but a role gives a name", t => { t.privacy.anonymous = true; }, "organization > roles > head > givesName", /gives a name/);
says("Access for a role that doesn't exist", t => { t.privacy.access[0].role = "boss"; }, "privacy > access > boss", /doesn't exist/);
says("Access in a sentence only", t => { delete t.privacy.access[0].may; }, "privacy > access > head > may", /"may" is missing in access line head/);
test("Three sides are fine. A comparison looks at the two it names", () => assert.deepEqual(broken(t => { t.organization.perspectives.push({ id: "third", label: "Third", role: "guest" }); }), []));
says("A comparison nobody can release", t => { delete t.collection; }, "collection > release", /which role releases/);
says("A card that counts something unknown", t => { t.reports[0].cards[0].counts.of = "smiles"; }, "reports > queue > cards > drafts > counts > of", /must be one of: forms/);
says("A card that would always show 0", t => { t.reports[0].cards[0].counts.where.state = "drat"; }, "reports > queue > cards > drafts", /would always be 0\. Use one of: not started, draft/);
says("A rating with no scale to use", t => { delete t.scales[0].default; t.items[1].type = "rating"; }, "items > q2 > scale", /needs an answer scale, and the project has no default one/);
says("Lowest above highest", t => { t.items[1].type = "number"; t.items[1].min = 5; t.items[1].max = 1; }, "items > q2", /lowest number above its highest/);
says("Two welcome notes", t => { t.content.push({ id: "again", type: "intro", text: "Hi." }); }, "content", /two welcome notes/);
says("An empty welcome note", t => { t.content[0].text = " "; }, "content > hello", /has no words/);
says("A newer format", t => { t.schema = "pact-template/9"; }, "schema", /This version of PACT reads/);

test("A file that isn't a template is refused whole, and never crashes the checker", () => {
  for (const file of ["", "{", "null", "[]", "7", '"x"', "{}", '{"items":[null]}', '{"rules":[3],"items":{}}', '{"__proto__":{"a":1}}']) { const r = readTemplate(file); assert.equal(r.template, null, file); assert(r.problems.length > 0 && r.problems.every(p => p.message.endsWith(".")), file); }
  assert.deepEqual(readTemplate("\uFEFF" + JSON.stringify(good)).template, good);
});
test("Any part replaced by the wrong thing is refused, and nothing crashes", () => {
  const places: [string[], Any][] = [];
  const walk = (v: unknown, path: string[]) => { if (v && typeof v === "object") for (const k of Object.keys(v)) { places.push([[...path, k], {}]); walk((v as Any)[k], [...path, k]); } };
  walk(good, []);
  assert(places.length > 150);
  for (const [path] of places) for (const wrong of [null, { odd: 1 }]) {
    const t = structuredClone(good) as Any, last = path.at(-1)!;
    path.slice(0, -1).reduce((o, k) => o[k], t)[last] = wrong;
    assert(validateTemplate(t).length > 0, `${path.join(" > ")} = ${JSON.stringify(wrong)}`);
  }
});

const kit = good as unknown as Template;
test("Permissions: only what is listed, and a role with no line gets its own form", () => {
  assert.deepEqual(["head", "baker", "guest", "nobody"].map(r => ["fill-form", "comparisons", "totals"].map(p => mayDo(kit, r, p))), [[true, true, true], [true, false, false], [true, false, false], [false, false, false]]);
});
test("Permissions: the owner can switch on only what the template marks", () => {
  assert.deepEqual([mayDo(kit, "baker", "totals", ["totals"]), mayDo(kit, "baker", "comparisons", ["comparisons"]), mayDo(kit, "guest", "totals", ["totals"])], [true, false, false]);
  assert.throws(() => mayDo(kit, "head", "evrything"), /Unknown permission/);
});
test("Cards: counted from the records, and not known is never zero", () => {
  const cards = [{ id: "a", label: "A", counts: { of: "forms", where: { perspective: "own", state: "draft" } } }, { id: "b", label: "B", counts: { of: "requests" } }];
  assert.deepEqual(countCards(cards, { forms: [{ perspective: "own", state: "draft" }, { perspective: "own", state: "submitted" }, { perspective: "seen", state: "draft" }] }).map(c => c.count), [1, null]);
  assert.deepEqual(countCards(cards, { forms: [], requests: [] }).map(c => c.count), [0, 0]);
});

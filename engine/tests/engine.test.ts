// The engine by itself, with a made-up subject. These pass with every folder in kits/ removed.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as engine from "../src/index.ts";
import type { CodeFormat, Template, When } from "../src/index.ts";

const { suppress, filterIsSafe, levelOf, scoreOne, teamFacts, validateTemplate, encodeResult, decodeResult, findCodes, holds, describe, sampleChange, compare } = engine;
const hidden = (counts: number[], min: number) => suppress(counts.map((count, i) => ({ id: "g" + i, label: "G" + i, count, score: 50 })), min);

const garden: Template = {
  id: "garden", version: "1.0.0", privacy: { minGroup: 3 }, stages: [{ id: "spring" }, { id: "summer" }],
  organization: { teams: [{ id: "soil", label: "Soil" }, { id: "water", label: "Water" }], roles: [{ id: "lead", label: "Lead gardener", givesName: true }, { id: "help", label: "Helper", givesName: false }] },
  scales: [{ id: "yn", default: true, options: [{ value: "yes", points: 1 }, { value: "no", points: 0 }, { value: "?", points: 0, missing: "not_sure" }] }],
  sections: [{ id: "beds", name: "Beds", weight: 30 }, { id: "taps", name: "Taps", weight: 10 }],
  items: [{ id: "bed-1", section: "beds", team: "soil", text: "Is it dug?", fix: "Dig." }, { id: "bed-2", section: "beds", team: "soil", text: "Is it fed?", fix: "Feed.", hiddenAt: ["spring"] }, { id: "tap-1", section: "taps", team: "water", text: "Does it run?", fix: "Mend." }],
  rules: [{ id: "levels", kind: "band", appliesTo: ["overall"], explain: "Good from 75.", bands: [{ band: "good", from: 75 }, { band: "poor", below: 75 }] }],
  reports: [{ id: "helpers", type: "team-report", team: "soil", roles: ["help"], column: "Helpers" }],
};

test("Small groups: hidden, with no count and no score", () => {
  assert.deepEqual([hidden([1], 2).groups[0], hidden([1], 2).total], [{ id: "g0", label: "G0", hidden: true }, null]);
  assert.equal(hidden([2], 2).groups[0]!.hidden, false);
  assert.deepEqual(hidden([4, 9], 5).groups[0], { id: "g0", label: "G0", hidden: true });
});
test("One small group: a second is hidden, so subtraction fails", () => assert.deepEqual(hidden([1, 6, 3], 2).groups.map(g => g.hidden), [true, false, true]));
test("No template can go below the floor of 2", () => assert.equal(hidden([1], 1).groups[0]!.hidden, true));
test("What is hidden always adds up to the minimum, for every mix of four groups up to 6", () => {
  for (const min of [2, 3, 5]) for (let n = 0; n < 7 ** 4; n++) {
    const counts = [n % 7, Math.floor(n / 7) % 7, Math.floor(n / 49) % 7, Math.floor(n / 343)], out = hidden(counts, min), gone = counts.filter((_, i) => out.groups[i]!.hidden).reduce((a, b) => a + b, 0);
    assert(counts.every((c, i) => c === 0 || c >= min || out.groups[i]!.hidden), String(counts));
    if (out.total !== null) assert(gone === 0 || gone >= min, String(counts));
  }
});
test("A filter that leaves one person in, or one person out, is refused", () => assert.deepEqual([filterIsSafe(2, 2, 2), filterIsSafe(2, 1, 2), filterIsSafe(6, 5, 2), filterIsSafe(6, 0, 2)], [true, false, false, true]));

test("A new subject scores by weight, with no code of its own", () => {
  const x = scoreOne(garden, { "bed-1": "yes", "bed-2": "no", "tap-1": "yes" });
  assert.deepEqual([x.overall, x.level, x.sections.map(s => s.score), x.fixes], [62.5, "poor", [50, 100], []]);
  assert.deepEqual([scoreOne(garden, { "bed-1": "yes", "tap-1": "yes" }, "spring").overall, scoreOne(garden, { "bed-1": "yes", "tap-1": "yes" }, "summer").missing], [100, ["bed-2"]]);
});
test("A true 75 is never pushed down by how computers keep fractions", () => {
  const rule = { id: "r", kind: "band" as const, bands: [{ band: "good", from: 75 }, { band: "poor", below: 75 }] };
  assert.deepEqual([74.99999999999999, 75, 74.99].map(n => levelOf(rule, n)), ["good", "good", "poor"]);
});
test("The project's own minimum also guards team facts", () => {
  const form = (role: string) => ({ role, date: "2026-12-01", stage: "summer", answers: { "bed-1": "yes", "bed-2": "yes", "tap-1": "no" } });
  assert.deepEqual([2, 3].map(n => { const f = teamFacts(garden, Array.from({ length: n }, () => form("help"))); return [f.columns.length, f.hidden]; }), [[0, 2], [1, 0]]);
});

test("An unknown condition stops with an error", () => assert.throws(() => holds({ sometimes: true } as When, { item: garden.items![0]!, answers: {}, gap: null }), /Unknown condition/));
test("A condition can be read aloud", () => assert.equal(describe({ all: [{ item: { critical: true } }, { anyPerspective: { answer: { eq: 1 } } }] }), "critical item, at least one side answered 1"));
test("A template that does not compare is not compared", () => assert.throws(() => compare(garden, { id: "x" }), /does not compare/));
test("A count that is not a count is refused", () => assert.throws(() => sampleChange("most", "8 of 10"), /not a count/));

test("Problems in a template come back in plain words", () => {
  assert.deepEqual(validateTemplate(garden), []);
  const broken = { ...garden, weather: {}, privacy: { minGroup: 1 }, items: [...garden.items!, { id: "bed-1", section: "roof" }], rules: [{ id: "x", kind: "guess" }] } as unknown as Template;
  assert.deepEqual(validateTemplate(broken), [
    `PACT doesn't recognize the setting "weather".`, `Two questions share the id "bed-1". Each needs its own.`, `PACT doesn't know how to run the rule "x".`,
    `The rule "x" doesn't say, in plain words, what it does.`, `Question bed-1 names a section that doesn't exist.`, "The smallest group must be 2 or more."]);
});

const format: CodeFormat = { prefix: "GRDN", template: { id: "garden", version: "1.0.0" }, fields: [
  { key: "i", name: "id", type: "id" }, { key: "d", name: "date", type: "date" }, { key: "r", name: "role", type: "role" }, { key: "g", name: "stage", type: "stage" }, { key: "a", name: "answers", type: "answers" }, { key: "w", name: "who", type: "text", max: 10, named: true }] };
const record = { id: "seed123", date: "2026-12-01T10:00:00.000Z", role: "lead", stage: "summer", answers: { "bed-1": "yes", "bed-2": "?", "tap-1": "no" }, who: "Émile" };
test("A code works for a new subject, with longer ids and answers", () => { const code = encodeResult(garden, format, record); assert.deepEqual(decodeResult(garden, format, code).record, record); assert.deepEqual(findCodes(format, `> ${code}\n`), [code]); });
test("A name is left out when the role gives none, on the way in and on the way out", () => {
  assert.equal(decodeResult(garden, format, encodeResult(garden, format, { ...record, role: "help" })).record.who, "");
  const sneaky: Template = { ...garden, organization: { roles: [{ id: "help", label: "Helper", givesName: true }] } };
  assert.equal(decodeResult(garden, format, encodeResult(sneaky, format, { ...record, role: "help" })).record.who, "");
});

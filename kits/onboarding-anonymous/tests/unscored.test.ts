// A project with no scores: nothing in the engine may invent one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupMinimum, levelRule, officialOf, orderOf, questionsFor, scoreOne, suppress, validateTemplate } from "../../../engine/src/index.ts";
import type { Template } from "../../../engine/src/index.ts";
import { json } from "../../../tools/kit-docs.ts";

const kit: Template = json(new URL("../template.json", import.meta.url));
test("No score, no level, no order and no official result", () => {
  const answers = Object.fromEntries(questionsFor(kit).map(i => [i.id, "Some words"])), x = scoreOne(kit, answers);
  assert.deepEqual([levelRule(kit), orderOf(kit), officialOf(kit, [{ role: "any", date: "2026-12-01", answers }])], [undefined, null, null]);
  assert.deepEqual([x.complete, x.overall, x.level, x.sections, x.teams, x.meters, x.fixes], [false, null, null, [], [], [], []]);
});
test("The project's own minimum of 5 is used", () => { assert.equal(groupMinimum(kit), 5); assert.deepEqual(suppress([{ id: "a", label: "A", count: 4 }, { id: "b", label: "B", count: 9 }], groupMinimum(kit)).groups[0], { id: "a", label: "A", hidden: true }); });
test("The template is sound", () => assert.deepEqual(validateTemplate(kit), []));

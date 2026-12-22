// The parts of expected-results.md that the engine calculates.
import assert from "node:assert/strict";
import { changeCard, decideSuggestion, runBrief, sampleChange } from "../../../engine/src/index.ts";
import type { Figures, Rule } from "../../../engine/src/index.ts";
import { bullets, cover, json, read } from "../../../tools/kit-docs.ts";

const at = (f: string) => new URL("../" + f, import.meta.url);
const demo = json(at("demo-data.json")), [weakest, disagreement]: { rules: Rule[] }[] = json(at("template.json")).briefs;
const figures = (returns: number | null, checks: string[] = []): Figures => ({
  areas: Object.entries(demo.areas as Record<string, number>).map(([id, score]) => ({ id, label: id, score, validResponses: id === "returns" ? returns : 24 })),
  groups: Object.entries(demo.groups as Record<string, number>).map(([id, score]) => ({ id, label: id, score })),
  checks: Object.fromEntries(checks.map(c => [c, true])),
});
const areas = (returns: number | null) => { const [r] = runBrief(weakest!, figures(returns)); assert(r?.kind === "areas"); return r.areas.map(a => [a.id, a.status]); };
const groups = (checks: string[]) => { const [r] = runBrief(disagreement!, figures(null, checks)); assert(r?.kind === "groups"); return [r.gap, r.status, r.unchecked.length]; };

cover(bullets(read(at("expected-results.md"))), {
  "Brief A": () => assert.deepEqual([demo.returnsValidResponses, 6, 10].map(n => areas(n)), ["count-missing", "too-few", "flagged"].map(s => [["ordering", "clear"], ["delivery", "clear"], ["returns", s]])),
  "Brief B": () => assert.deepEqual([groups(["group-sizes", "question-overlap"]), groups(["group-sizes", "question-overlap", "scoring"])], [[25, "check-first", 1], [25, "flagged", 0]]),
  "Both briefs run side by side": () => { const f = figures(10), before = structuredClone(f); runBrief(weakest!, f); runBrief(disagreement!, f); assert.deepEqual(f, before); },
  'The "+8%" change card': () => assert.deepEqual([changeCard({ change: demo.changeShownInReference }).available, changeCard({ baseline: 1, from: 1, to: 1, unit: 1 }).available], [false, true]),
  "Follow-up.": () => assert.deepEqual(sampleChange(demo.followUp.baseline, demo.followUp.afterThreeMonths), { from: 60, to: 80, points: 20, small: true }),
  "Action plan": () => assert.equal(decideSuggestion({ text: "Mine" }, "Theirs", "reject").text, "Mine"),
}, { "Knowledge example": "Shown by a page, not calculated. The prototype's self-test covers it" });

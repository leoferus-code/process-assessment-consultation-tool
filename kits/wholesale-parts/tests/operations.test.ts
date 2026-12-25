// The three made-up operations from expected-results.md, on the real engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { officialOf, runBrief, scoreOne, teamFacts } from "../../../engine/src/index.ts";
import type { Figures, Response, Rule, Template } from "../../../engine/src/index.ts";
import { bullets, cover, json, read, section } from "../../../tools/kit-docs.ts";

const at = (f: string) => new URL("../" + f, import.meta.url);
const kit: Template = json(at("template.json")), [weakest, disagreement] = kit.briefs as unknown as { rules: Rule[] }[];
const places: { id: string; responses: Response[] }[] = json(at("demo-data.json")).collections;
const one = (n: number) => Math.round(n * 10) / 10;

// The same figures a page makes from a group report, and what both briefs say about them.
function look(id: string) {
  const list = places.find(p => p.id === id)!.responses, official = scoreOne(kit, officialOf(kit, list)!.answers), facts = teamFacts(kit, list);
  const inSection = (s: string) => facts.items.filter(i => kit.items!.find(q => q.id === i.id)!.section === s);
  const figures: Figures = {
    areas: facts.everyone.sections.filter(s => s.score !== null).map(s => ({ id: s.id, label: s.name, score: s.score!, validResponses: Math.max(0, ...inSection(s.id).map(i => i.everyone!.total)) })),
    groups: facts.columns.filter(c => c.scores.overall !== null).map(c => ({ id: c.names.join(), label: c.names.join(), score: c.scores.overall! })), checks: {},
  };
  const [areas] = runBrief(weakest!, figures), [groups] = runBrief(disagreement!, figures);
  assert(areas?.kind === "areas" && groups?.kind === "groups");
  return { people: list.length, score: one(official.overall!), level: official.level, reasons: official.reasons.map(r => r.because.join()), fixes: official.fixes.slice(0, 3).map(f => f.id),
    flagged: areas.areas.filter(a => a.status === "flagged").map(a => [a.id, one(a.score), a.validResponses]), low: areas.areas.reduce((a, b) => (b.score < a.score ? b : a)).id,
    groups: figures.groups.map(g => [g.id, one(g.score)]), gap: one(groups.gap), said: groups.status, meters: Object.fromEntries(official.meters.map(m => [m.id, one(m.score!)])) };
}

cover(bullets(section(read(at("expected-results.md")), "## The three made-up operations")), {
  "Maple, official": () => { const x = look("maple"); assert.deepEqual([x.people, x.score, x.level, x.reasons, x.fixes], [10, 66, "uneven", ["R2,R4", "Returns, credits and collections"], ["R2", "R4", "R6"]]); },
  "Maple, brief A": () => { const x = look("maple"); assert.deepEqual([x.flagged, x.low], [[["W6", 23.9, 10]], "W6"]); },
  "Maple, brief B": () => { const x = look("maple"); assert.deepEqual([x.groups, x.gap, x.said], [[["Parts Director or Manager", 66], ["Other managers", 55.6], ["Staff", 58.8]], 10.3, "clear"]); },
  "Maple, meters": () => { const { meters: m } = look("maple"); assert.deepEqual([m["returns-checked"], m["credits-issued"]], [33.3, 11.1]); },
  "Cedar, official": () => { const x = look("cedar"); assert.deepEqual([x.people, x.score, x.level, x.reasons], [12, 85.8, "steady", []]); },
  "Cedar, brief A": () => { const x = look("cedar"); assert.deepEqual([x.flagged, x.low], [[], "W1"]); },
  "Cedar, brief B": () => { const x = look("cedar"); assert.deepEqual([x.groups, x.gap, x.said], [[["Parts Director or Manager", 85.8], ["Other managers", 79.4], ["Staff", 47]], 38.8, "check-first"]); },
  "Birch, official": () => { const x = look("birch"); assert.deepEqual([x.people, x.score, x.level], [8, 83.2, "steady"]); },
  "Birch, both briefs": () => { const x = look("birch"); assert.deepEqual([x.flagged, x.low, x.gap, x.said], [[], "W4", 1.6, "clear"]); },
  "Birch, other managers": () => { const x = look("birch"); assert.deepEqual(x.groups.map(g => g[0]), ["Parts Director or Manager", "Staff"]); },
});

test("The weights add up to 100, and the saved briefs come first", () => {
  assert.equal(kit.sections!.reduce((n, s) => n + s.weight, 0), 100);
  assert.deepEqual(kit.briefs!.slice(0, 2).map(b => (b as { id: string }).id), ["weakest-process", "resolve-disagreement"]);
});
test("Every scored question says what to do when the answer is low", () => assert.deepEqual(kit.items!.filter(i => i.scored !== false && !i.fix).map(i => i.id), []));

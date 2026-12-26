// PACT must work for any subject, not only the ones that have a template.
// 1. Random projects: made-up subjects run from the check to the results, and basic truths always hold.
// 2. New words: every word that belongs to a project becomes nonsense, and the results stay the same. So the engine can't know the subject.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { COUNTABLE, TEMPLATE, betweenObservers, canScore, checkTemplate, closeForm, compare, compareSeveral, groupMinimum, mayDo, questionsFor, questionsNow, scoreOne, seenIn, teamFacts } from "../src/index.ts";
import type { Answers, Collection, Response, Shape, Template } from "../src/index.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import { dice, fillIn, makeProject } from "./anything.ts";

const PROJECTS = 1500;
const responsesFor = (kit: Template, seed: number): Response[] => {
  const d = dice(seed), roles = kit.organization?.roles || [], stages = (kit.stages || []).map(s => s.id);
  return d.many(d.upTo(9), n => { const stage = stages.length ? d.pick(stages) : undefined; return { role: roles.length ? d.pick(roles).id : "anyone", date: `2026-01-${10 + n}`, ...(stage ? { stage } : {}), secret: "SECRET", answers: fillIn(kit, seed * 31 + n, questionsFor(kit, { stage }), 0) as Answers }; });
};
const pairFor = (kit: Template, seed: number): Collection => ({ id: "c", submissions: (kit.organization?.perspectives || []).map((p, n) => ({ perspective: p.id, state: "submitted", answers: fillIn(kit, seed * 17 + n, kit.items || []) as Answers })) });

// Three observers of each person, for five people in two rounds.
const severalFor = (kit: Template, seed: number): Collection[] => Array.from({ length: 10 }, (_, n) => ({ id: `c${n}`, submissions: [...["w1", "w2", "w3"].map((who, k) => ({ who, perspective: kit.comparison!.direction.minus, state: "submitted", answers: fillIn(kit, seed * 13 + n * 7 + k, kit.items || []) as Answers })), { who: "own", perspective: kit.comparison!.direction.value, state: "submitted", answers: fillIn(kit, seed * 13 + n, kit.items || []) as Answers }] }));
const betweenFor = (kit: Template, list: Collection[]) => betweenObservers(kit, list.map((c, n) => seenIn(kit, c, { subject: `p${n % 5}`, round: n < 5 ? 1 : 2 })));

test(`${PROJECTS} made-up projects, each a different subject, run from start to finish`, () => {
  const seen = { scored: 0, compared: 0, anonymous: 0, shown: 0, types: new Set<string>(), waiting: 0, opened: 0, several: 0 };
  for (let seed = 1; seed <= PROJECTS; seed++) {
    const kit = makeProject(seed), why = `project ${seed}`;
    assert.deepEqual(checkTemplate(kit), [], why);
    (kit.items || []).forEach(i => seen.types.add(i.type!));
    if (kit.privacy?.anonymous) seen.anonymous++;

    for (const r of responsesFor(kit, seed)) {
      const form = closeForm(kit, { stage: r.stage }, r.answers), x = scoreOne(kit, r.answers, r.stage);
      assert.deepEqual(form.problems, [], why);
      assert.equal(Object.keys(form.answers).length, kit.items!.length, why);
      const now = new Set(questionsNow(kit, r.stage ? { stage: r.stage } : {}, r.answers).map(i => i.id));
      for (const i of kit.items!) { assert.equal(form.answers[i.id]!.missing === "hidden", !now.has(i.id), why); if (i.askWhen) { seen.waiting++; if (now.has(i.id)) seen.opened++; } }
      if (x.overall !== null) { seen.scored++; assert(x.overall >= 0 && x.overall <= 100 && x.level !== null, why); }
      if (x.complete && kit.rules!.some(q => q.kind === "band") && questionsFor(kit, { stage: r.stage }).every(i => !canScore(kit, i))) assert.equal(x.overall, null, why);
    }
    const responses = responsesFor(kit, seed), facts = teamFacts(kit, responses), least = groupMinimum(kit);
    assert(facts.columns.every(c => c.official || c.count >= least), why);
    assert(!JSON.stringify(facts).includes("SECRET") && !/NaN|Infinity/.test(JSON.stringify(facts)), why);
    if (facts.columns.length) seen.shown++;

    if (kit.comparison) {
      const c = pairFor(kit, seed), r = compare(kit, c); seen.compared++;
      assert.equal(r.status, "compared", why);
      for (const row of r.rows) assert(row.gap === null ? !row.paired : row.gap === row.points[kit.comparison.direction.value]! - row.points[kit.comparison.direction.minus]!, why);
      assert.deepEqual(compare(kit, c), r, why);
      if (seed % 5 === 0) {
        const list = severalFor(kit, seed), s = compareSeveral(kit, list[0]!), b = betweenFor(kit, list); seen.several++;
        assert.deepEqual(s.included, ["w1", "w2", "w3"], why);
        for (const a of s.average) if (a.average !== null) assert(a.lowest! <= a.average + 1e-9 && a.average <= a.highest! + 1e-9 && a.observers >= 1 && a.apart === a.highest! - a.lowest!, why);
        for (const o of s.observers) for (const u of o.result.ranked) assert(s.ranked.some(x => x.id === u.id && x.tier <= u.tier), `${why}: an urgent answer from one observer was lost`);
        const sum = b.observers.every(o => o.difference !== null) ? 0 : null; assert(sum === null || !/NaN|Infinity/.test(JSON.stringify(b)), why);
      }
    }
    for (const role of kit.organization?.roles || []) assert.equal(mayDo(kit, role.id, "setup"), false, why);
  }
  // The test would mean little if the dice never made these.
  assert(seen.scored > 1000 && seen.compared > 300 && seen.anonymous > 200 && seen.shown > 200 && seen.waiting > 1000 && seen.opened > 500 && seen.waiting - seen.opened > 500 && seen.several > 60, JSON.stringify(seen));
  assert.deepEqual([...seen.types].sort(), ["choice", "date", "many", "number", "rating", "text"]);
});

// ---- New words ----
// PACT's own words: the choices listed in the shared shape, and the few written out here. Everything else belongs to the project.
// The list is written out on purpose. If someone put a subject word in the engine, it would not be here, and this test would fail.
const PACTS_OWN = new Set(["pact-template/0.3", "overall", "team", "section", "numeric", "gap", "order", "compared", "waiting", "official", "higher", "lower", "neither", "growing", "shrinking", "steady"]), visited = new Set<Shape>();
(function choices(s: Shape): void {
  if (visited.has(s)) return;
  visited.add(s);
  if (s.is === "one-of") s.options.forEach(o => PACTS_OWN.add(o));
  else if (s.is === "list" || s.is === "map") choices(s.of);
  else if (s.is === "either") s.shapes.forEach(choices);
  else if (s.is === "group") Object.values(s.fields).forEach(choices);
  else if (s.is === "by-kind") for (const [k, x] of Object.entries(s.kinds)) { PACTS_OWN.add(k); choices(x); }
})(TEMPLATE);
Object.keys(ABOUTS).forEach(s => PACTS_OWN.add(s));
for (const load of Object.values(ABOUTS)) Object.keys(((await load()) as { default: { permissions?: object } }).default.permissions ?? {}).forEach(s => PACTS_OWN.add(s)); // what a part brings, such as the right to make plans
Object.values(COUNTABLE).flat().forEach(s => PACTS_OWN.add(s));
function renamer() {
  const names = new Map<string, string>();
  const word = (s: string): string => {
    if (PACTS_OWN.has(s) || /^\d+$/.test(s) || /^\d+\.\d+\.\d+$/.test(s) || /^\d{4}-/.test(s) || s === "") return s;
    if (s.startsWith("answer.")) return `answer.${word(s.slice(7))}`;
    if (!names.has(s)) names.set(s, `n${names.size + 1}`);
    return names.get(s)!;
  };
  const all = (v: unknown, keys: boolean): unknown => typeof v === "string" ? word(v) : Array.isArray(v) ? v.map(x => all(x, keys)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [keys ? word(k) : k, all(x, ["terms", "textAt", "fixAt", "anchors", "answers", "raw", "points"].includes(k) && typeof x === "object" && !Array.isArray(x))])) : v;
  return { word, all: <T>(v: T): T => all(v, false) as T, size: () => names.size };
}
// The parts of a result that are numbers and names. Whole sentences are built from the project's words, so they differ by design.
const bare = (v: unknown): unknown => Array.isArray(v) ? v.map(bare) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => !["text", "explain", "why", "item"].includes(k)).map(([k, x]) => [k, bare(x)])) : v;

function sameAfterRenaming(kit: Template, responses: Response[], pairs: Collection[], why: string) {
  const r = renamer(), other = r.all(kit);
  assert.deepEqual(checkTemplate(other), [], why);
  for (const x of responses) assert.deepEqual(bare(scoreOne(other, r.all(x).answers, r.all(x).stage)), r.all(bare(scoreOne(kit, x.answers, x.stage))), why);
  assert.deepEqual(bare(teamFacts(other, r.all(responses))), r.all(bare(teamFacts(kit, responses))), why);
  if (kit.comparison) for (const c of pairs) assert.deepEqual(bare(compare(other, r.all(c))), r.all(bare(compare(kit, c))), why);
  if (kit.comparison) { const list = severalFor(kit, 3), renamed = list.map(c => r.all(c)); assert.deepEqual(bare(compareSeveral(other, renamed[0]!)), r.all(bare(compareSeveral(kit, list[0]!))), why); assert.deepEqual(betweenFor(other, renamed), r.all(betweenFor(kit, list)), why); }
  return r.size();
}
test("New words, same results: 400 made-up projects", () => { for (let seed = 1; seed <= 400; seed++) { const kit = makeProject(seed); sameAfterRenaming(kit, responsesFor(kit, seed), [pairFor(kit, seed)], `project ${seed}`); } });

const kits = new URL("../../kits/", import.meta.url);
for (const folder of existsSync(kits) ? readdirSync(kits).filter(d => existsSync(new URL(`${d}/template.json`, kits))) : []) test(`New words, same results: ${folder}`, () => {
  const kit: Template = JSON.parse(readFileSync(new URL(`${folder}/template.json`, kits), "utf8"));
  let renamed = 0;
  for (let seed = 1; seed <= 60; seed++) renamed = sameAfterRenaming(kit, responsesFor(kit, seed), [pairFor(kit, seed)], `${folder} ${seed}`);
  assert(renamed > 10);
});
test("The rename test can fail: an engine that knew one word would be caught", () => {
  const kit = makeProject(3), r = renamer(), secret = kit.items![0]!.id;
  const cheating = (t: Template) => t.items!.filter(i => i.id !== secret).map(i => i.id);
  assert.notDeepEqual(cheating(r.all(kit)), r.all(cheating(kit)));
});

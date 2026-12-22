// The report privacy tests from expected-results.md, on the real engine.
// The engine returns numbers, not pages. So these tests check that nothing private is in what it returns.
import assert from "node:assert/strict";
import { test } from "node:test";
import { columnScores, questionsFor, scoreOne, sumOf, tallyOf, teamColumns, teamFacts } from "../../../engine/src/index.ts";
import type { Response, Template } from "../../../engine/src/index.ts";
import { bullets, cover, json, read, section } from "../../../tools/kit-docs.ts";

const at = (f: string) => new URL("../" + f, import.meta.url);
const kit: Template = json(at("template.json")), items = kit.items!, doc = read(at("expected-results.md"));
let seed = 7;
const any = () => "210x"[(seed = (seed * 1103515245 + 12345) % 2147483648) >> 16 & 3]!;
const form = (role: string, pick: () => string = any, stage = "run"): Response => ({ role, stage, date: "2026-12-03", name: "SECRET NAME", notes: { A1: "SECRET NOTE" }, answers: Object.fromEntries(items.map(i => [i.id, pick()])) });
const sizes = (n: Record<string, number>) => Object.entries(n).flatMap(([role, count]) => Array.from({ length: count }, () => form(role)));
const near = (a: number | null, b: number | null) => assert(Math.abs(a! - b!) < 1e-6, `${a} is not ${b}`);

cover(bullets(section(doc, "## Report privacy tests")), {
  "511 team-size": () => {
    let runs = 0;
    for (let sm = 0; sm < 2; sm++) for (let gm = 0; gm < 4; gm++) for (let te = 0; te < 4; te++) for (let ad = 0; ad < 4; ad++) for (let pa = 0; pa < 4; pa++) {
      const list = sizes({ sm, gm, te, ad, pa });
      if (!list.length) continue;
      const g = teamColumns(kit, list), staff = g.columns.filter(c => !c.official); runs++;
      assert(staff.every(c => c.people.length > 1));
      assert.equal(g.count + g.hidden, list.length);
      assert(g.hidden <= 1 && !(g.hidden && staff.length));
      for (const i of items) { const all = sumOf(kit, g.columns, i); if (all) assert.equal(all.total, g.columns.reduce((n, c) => n + (tallyOf(kit, c, i) || []).reduce((a, v) => a + v, 0), 0)); }
      const shown = JSON.stringify(teamFacts(kit, list));
      assert(!/SECRET|"people"|"answers"|"notes"/.test(shown));
    }
    assert.equal(runs, 511);
  },
  "Mixed stages": () => {
    const list = [form("sm"), form("te"), form("te", any, "none"), form("ad"), form("ad")], g = teamColumns(kit, list), late = items.find(i => i.id === "F2")!;
    assert.equal(tallyOf(kit, g.columns.find(c => c.people[0]!.role === "te")!, late), null);
    assert.equal(sumOf(kit, g.columns, late)!.total, 3);
    assert.equal(teamFacts(kit, list).mixedStages, true);
  },
  "Averages equal": () => {
    const list = [form("sm"), form("te"), form("te"), form("te")], s = columnScores(kit, [teamColumns(kit, list).columns[1]!]), each = list.slice(1).map(r => scoreOne(kit, r.answers, r.stage));
    const mean = (f: (x: (typeof each)[number]) => number | null) => each.reduce((n, x) => n + f(x)!, 0) / 3;
    near(s.overall, mean(x => x.overall));
    s.teams.forEach((t, i) => near(t.score, mean(x => x.teams[i]!.score)));
    s.sections.forEach((t, i) => near(t.score, mean(x => x.sections[i]!.score)));
    near(s.meters[0]!.score, mean(x => x.meters[0]!.score));
  },
}, { "The facts section": "The engine's part is the next test. Escaping belongs to the pages, so the prototype's self-test covers it" });

test("Every report is built from one set of facts, with no person in it", () => {
  const list = [form("sm"), form("te"), form("te"), form("ad")], facts = teamFacts(kit, list);
  assert.deepEqual(teamFacts(kit, [...list]), facts);
  assert(!/SECRET/.test(JSON.stringify(facts)));
  assert.deepEqual(facts.columns.map(c => [c.names, c.count]), [[["Service Manager"], 1], [["Technicians", "Advisors"], 3]]);
});
test("Two people in all, on two teams: joined, never apart", () => assert.deepEqual(teamFacts(kit, [form("te"), form("ad")]).columns.map(c => c.count), [2]));
test("One person, and no official form: only counted", () => { const f = teamFacts(kit, [form("te")]); assert.deepEqual([f.columns, f.hidden, f.items], [[], 1, []]); });
test("Changing the stage shows 30 or 33 questions", () => assert.deepEqual(["none", "new", "run"].map(stage => questionsFor(kit, { stage }).length), [30, 33, 33]));

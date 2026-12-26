import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { section, tableRows } from "../../../tools/kit-docs.ts";
import { compare, scoreOne } from "../../../engine/src/index.ts";
import type { Collection, Figures, Template } from "../../../engine/src/index.ts";
import { explained, forReport, fromBrief, fromComparison, fromCount, fromScore, inWords, mayUse, sinceThen, sourceWarnings } from "../finding.ts";

const kits = new URL("../../../kits/", import.meta.url), read = (d: string, f: string) => { const at = new URL(`${d}/${f}`, kits); return existsSync(at) ? JSON.parse(readFileSync(at, "utf8")) : null; };
const all = readdirSync(kits).map(d => ({ kit: read(d, "template.json") as Template, demo: read(d, "demo-data.json") })).filter(x => x.kit);
// Found by what they hold, never by name: one with two dashboard questions, one with two sides.
const { kit, demo } = all.find(x => x.demo?.figures)!, two = all.find(x => x.kit.comparison)!, TODAY = "2026-12-25";
const source = { id: "proc", title: "Handling procedure", kind: "procedure", date: "2026-03-01", status: "approved" }, known: Template = { ...kit, sources: [source, { id: "old", title: "Old manual", date: "2021", status: "approved" }, { id: "talk", title: "What people say", status: "to-check" }] };
const figures = (answers: number | null, checks: string[] = []): Figures => ({ areas: demo.figures.areas.map((a: { id: string }) => ({ ...a, label: a.id, validResponses: a.id === demo.figures.areas.find((x: { validResponses?: null }) => x.validResponses === null).id ? answers : 24 })), groups: demo.figures.groups.map((g: { id: string }) => ({ ...g, label: g.id })), checks: Object.fromEntries(checks.map(c => [c, true])) });
const [weak, apart] = kit.briefs! as Parameters<typeof fromBrief>[1][];

test("43% without a count is not a finding. It says what is missing", () => {
  const [f, ...rest] = fromBrief(kit, weak!, figures(null));
  assert.equal(rest.length, 0);
  assert.deepEqual([f!.state, f!.evidence!.value, f!.evidence!.answered, f!.missing, f!.next], ["too-little", 43, null, ["count"], undefined]);
  assert.deepEqual([fromBrief(kit, weak!, figures(6))[0]!.state, fromBrief(kit, weak!, figures(6))[0]!.missing], ["too-little", ["more-answers"]]);
  const enough = fromBrief(kit, weak!, figures(10))[0]!;
  assert.deepEqual([enough.state, enough.rule!.id, enough.version, enough.evidence!.needs, enough.next!.text], ["found", weak!.rules![0]!.id, kit.version, 10, weak!.nextStep]);
});
test("too few people show nothing at all, not even the score", () => {
  const f = fromBrief(kit, weak!, figures(1))[0]!;
  assert.deepEqual([f.state, f.missing, f.evidence!.value, f.evidence!.answered], ["too-little", ["too-few-to-show"], undefined, null]);
  assert.equal(JSON.stringify(f).includes("43"), false);
  // The line is there for a high score too. Otherwise the line itself would say that the score was low.
  const high = figures(1); assert.deepEqual(fromBrief(kit, weak!, { ...high, areas: high.areas.map(a => ({ ...a, score: 90 })) }), [f]);
});
test("a gap between groups is about agreement, and is checked first", () => {
  const f = fromBrief(kit, apart!, figures(null))[0]!, done = fromBrief(kit, apart!, figures(null, ["group-sizes", "question-overlap", "scoring"]))[0]!;
  assert.deepEqual([f.about, f.state, f.evidence!.gap, f.next], ["agreement", "check-first", 25, undefined]);
  assert.deepEqual([done.state, done.next!.text], ["found", apart!.nextStep]);
});
test("68% and 48 hours: the question, the count and the place in the source, and the cause stays a guess", () => {
  const item = kit.items![0]!, f = fromCount(known, { item: item.id, met: 17, of: 25, finding: "slower than the procedure", cite: { source: "proc", where: "section 3" }, needs: 10, guesses: ["Unclear ownership"], next: { text: "Look at the open cases every day", by: "person", cites: [{ source: "proc", where: "section 3" }] } });
  const e = explained(known, f, TODAY);
  assert.deepEqual([e.known.evidence!.question, e.known.evidence!.value, e.known.evidence!.met, e.known.evidence!.answered], [item.text, demo.figures.knowledgeExample.share, 17, 25]);
  assert.deepEqual([e.sources, e.guesses, e.next!.usable, e.warnings], [[{ title: "Handling procedure", where: "section 3" }], ["Unclear ownership"], true, []]);
  assert.equal(JSON.stringify(e.known).includes("ownership"), false, "a guess never stands with what is known");
  assert.deepEqual([fromCount(known, { item: item.id, met: null, of: null, finding: "x", cite: {} }).missing, fromCount(known, { item: item.id, met: 1, of: 1, finding: "x", cite: {} }).evidence!.value], [["count"], undefined]);
});
test("a source that is old, not approved or unknown gets a warning", () => {
  assert.deepEqual([sourceWarnings(known, "proc", TODAY), sourceWarnings(known, "old", TODAY), sourceWarnings(known, "talk", TODAY), sourceWarnings(known, "nowhere", TODAY)], [[], ["old"], ["to-check", "no-date"], ["unknown"]]);
  assert.deepEqual(sourceWarnings(known, "proc", TODAY, 6), ["old"]);
});
test("advice without a source can't be used until someone adds one", () => {
  const rule = weak!.rules![0]!.id;
  assert.deepEqual([[], [{ source: "nowhere" }], [{ source: "proc" }], [{ source: "talk" }], [{ rule }]].map(cites => mayUse(known, { text: "Do this", by: "ai", cites })), [false, false, true, true, false]);
  assert.equal(mayUse(known, { text: "Do this", by: "pact", cites: [{ rule }] }), true);
  const f = inWords(known, { id: "1", observation: "People wait at the desk.", next: { text: "Add a second desk", by: "person", cites: [] } }), e = explained(known, f, TODAY);
  assert.deepEqual([e.next!.usable, e.missing, forReport(known, [f], "full", TODAY)[0]!.next, forReport(known, [f], "short", TODAY)[0]!.next], [false, ["source"], null, null]);
});
test("a finding in words needs no number, but a bare percentage is pointed out", () => {
  const plain = inWords(kit, { id: "1", observation: " Two people asked for the same key. " });
  assert.deepEqual([plain.state, plain.missing, plain.evidence, plain.observation], ["found", [], undefined, "Two people asked for the same key."]);
  assert.deepEqual([inWords(kit, { id: "1", observation: "80% wait too long" }).missing, inWords(kit, { id: "1", observation: "80% wait too long", answered: 20 }).missing], [["count"], []]);
});
test("two sides: performance and agreement are separate, and a missing side is no finding about a person", () => {
  const c = two.demo.collections[0] as Collection, r = compare(two.kit, c), list = fromComparison(two.kit, r, { collection: c.id }), of = (item: string) => list.filter(f => f.evidence!.item === item).map(f => f.about).sort();
  const weakBoth = r.rows.find(x => x.gap === 0 && Object.values(x.points).every(p => p !== null && p <= 2))!, onlyApart = r.rows.find(x => x.gap === 2)!, oneSide = r.rows.find(x => !x.paired)!;
  assert.deepEqual(of(weakBoth.id), ["performance"], "both agree that it is weak");
  assert(of(onlyApart.id).includes("agreement"));
  assert(list.filter(f => f.evidence!.item === oneSide.id && f.about === "coverage").every(f => f.state === "too-little" && f.missing.includes("other-side") && f.evidence!.gap === null));
  assert(list.some(f => f.evidence!.item === oneSide.id && f.about === "coverage"));
  assert.equal(new Set(list.map(f => f.id)).size, list.length);
  // The most urgent comes first, and nobody has to read that something is fine.
  assert.equal(list[0]!.evidence!.item, r.lead!.id);
  const fine = r.rows.filter(x => x.gap === 0 && !r.ranked.some(k => k.id === x.id) && !x.findings.some(f => two.kit.rules!.some(k => k.kind === "flag" && k.then?.finding === f.finding))); assert(fine.length > 3); assert(fine.every(x => !of(x.id).length));
  assert.deepEqual(fromComparison(two.kit, compare(two.kit, { ...c, submissions: c.submissions!.slice(0, 1) })), [], "nothing before both sides are in");
});
test("every reader gets the same numbers, and a saved finding says if it still holds", () => {
  const list = [...fromBrief(known, weak!, figures(10)), ...fromBrief(known, apart!, figures(10))], full = forReport(known, list, "full", TODAY), short = forReport(known, list, "short", TODAY);
  assert(short.length < full.length);
  for (const s of short) assert.deepEqual(s.known, full.find(f => f.known.id === s.known.id)!.known);
  assert.deepEqual([sinceThen(list[0]!, list), sinceThen(list[0]!, fromBrief(known, weak!, figures(12))), sinceThen(list[0]!, [])], ["same", "changed", "gone"]);
});
test("an official result gives its fixes in the project's own order", () => {
  const c = demo.collections[0], one = c.responses[0], s = scoreOne(kit, one.answers), list = fromScore(kit, s, { collection: c.id });
  assert(list.length > 0);
  assert.deepEqual(list.map(f => f.evidence!.item), s.fixes.map(f => f.id));
  assert(list.every(f => mayUse(kit, f.next!)));
});
test("two sides: every line of the example's expected results gives exactly the findings it names", () => {
  const folder = readdirSync(kits).find(d => read(d, "template.json")?.comparison)!, doc = readFileSync(new URL(`${folder}/expected-results.md`, kits), "utf8").replaceAll("\r\n", "\n"), rows = tableRows(section(doc, "## Event E1: side-by-side comparison")), c = two.demo.collections[0] as Collection, r = compare(two.kit, c), list = fromComparison(two.kit, r, { collection: c.id });
  assert.equal(rows.length, two.kit.items!.length); const seen = new Set<string>(), hits = new Map<string, number>();
  // What each phrase in the document means: what the finding is about, its word, and if PACT says that something is so.
  const PHRASES: [RegExp, string][] = [[/^Aligned strength/, "performance shared-strength found"], [/high-priority investigation/, "agreement high-priority investigation found"], [/^Investigate/, "agreement investigate found"], [/^Discuss/, "agreement discuss found"], [/^Shared development need/, "performance shared-development-need found"], [/^Evidence gap/, "coverage evidence gap too-little"], [/Observation outstanding/, "performance Observation outstanding too-little"], [/^Applicability disagreement/, "coverage applicability disagreement too-little"], [/^Immediate management review/, "performance Immediate management review found"]];
  for (const [name, , , gap, expected] of rows as string[][]) {
    const item = name!.split(" ")[0]!, mine = list.filter(f => f.evidence!.item === item), want = PHRASES.filter(([re]) => { const hit = re.test(expected!); if (hit) hits.set(String(re), 1); return hit; }).map(([, w]) => w).sort(); seen.add(item);
    assert.deepEqual(mine.map(f => `${f.about} ${f.finding} ${f.state}`).sort(), want, `${name}: ${expected}`); if (!want.length) assert.match(expected!, /^Aligned(\.|$)/, `${name} has a phrase this test doesn't know`);
    for (const f of mine) assert.equal(f.evidence!.gap, gap === "none" ? null : Number(gap!.replace("−", "-")), name);
  }
  assert.equal(seen.size, rows.length); assert.equal(hits.size, PHRASES.length, "every phrase is used"); assert(list.every(f => seen.has(f.evidence!.item!)), "and nothing else is found");
});

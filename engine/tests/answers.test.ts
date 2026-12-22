// Every way to answer, and scores that aren't blocked by questions that can't be scored. The subjects are made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptAnswer, checkRecord, closeForm, compare, scoreOne, teamFacts, whatChanged } from "../src/index.ts";
import type { Item, Template } from "../src/index.ts";

const hive = {
  schema: "pact-template/0.3", id: "hive", version: "1.0.0", organization: { teams: [{ id: "yard", label: "Yard" }], roles: [{ id: "keeper", label: "Keeper" }] },
  scales: [{ id: "s", default: true, options: [{ value: "bad", label: "Bad", points: 0 }, { value: "good", label: "Good", points: 2 }, { value: "na", label: "Doesn't apply", missing: "not_applicable" }] }],
  sections: [{ id: "bees", name: "Bees", weight: 50 }, { id: "honey", name: "Honey", weight: 50 }],
  items: [{ id: "calm", text: "Calm?", section: "bees", type: "rating" }, { id: "queen", text: "Queen seen?", section: "bees", type: "rating" }, { id: "full", text: "Full?", section: "honey", type: "rating" },
    { id: "frames", text: "Frames", type: "number", min: 1, max: 10 }, { id: "seen", text: "Seen", type: "many", scale: "s" }, { id: "day", text: "Day", type: "date" }, { id: "say", text: "Anything else?", type: "text", section: "honey" }],
  rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "strong", from: 50 }, { band: "weak", below: 50 }] }],
  reports: [{ id: "r", type: "team-report", team: "yard", roles: ["keeper"], column: "Keepers" }],
} as unknown as Template;
const item = (id: string) => hive.items!.find(i => i.id === id) as Item;

test("Six ways to answer: each takes what fits, and refuses the rest", () => {
  const good = { calm: "good", frames: 10, seen: ["good", "bad"], day: "2028-02-29", say: "さくら 🐝" }, bad = { calm: "great", frames: 11, seen: ["good", "good"], day: "2026-02-29", say: 7 };
  for (const [id, v] of Object.entries(good)) assert.deepEqual(acceptAnswer(hive, item(id), v), { value: v, missing: null });
  for (const [id, v] of Object.entries(bad)) assert("problem" in acceptAnswer(hive, item(id), v as never), id);
  for (const v of [null, undefined, ""]) assert.deepEqual(acceptAnswer(hive, item("say"), v), { value: null, missing: "unanswered" });
});
test("A comment, a number or a date never blocks a score", () => {
  const x = scoreOne(hive, { calm: "good", queen: "bad", full: "good" });
  assert.deepEqual([x.complete, x.overall, x.level], [true, 75, "strong"]);
  assert.deepEqual(scoreOne(hive, { calm: "good", queen: "bad", frames: 3, say: "x" }).missing, ["full"]);
});
test("Doesn't apply leaves a question out. It is not a zero", () => {
  assert.deepEqual(scoreOne(hive, { calm: "good", queen: "na", full: "good" }).overall, 100);
  assert.deepEqual(scoreOne(hive, { calm: "good", queen: "good", full: "na" }).sections.map(s => s.id), ["bees"]);
  const none = scoreOne(hive, { calm: "na", queen: "na", full: "na" }); assert.deepEqual([none.complete, none.overall, none.level], [true, null, null]);
  const form = (queen: string) => ({ role: "keeper", date: "2026-01-01", answers: { calm: "good", queen, full: "good" } });
  assert.equal(teamFacts(hive, [form("good"), form("na")]).items.find(i => i.id === "queen")!.everyone!.percent, 100);
});
test("A sent form has a line for every question, and nothing extra gets in", () => {
  const f = closeForm(hive, {}, { calm: "na", say: { missing: "skipped" } });
  assert.deepEqual([Object.keys(f.answers).length, f.answers.calm, f.answers.say, f.unanswered], [7, { value: "na", missing: "not_applicable" }, { value: null, missing: "skipped" }, ["queen", "full", "frames", "seen", "day"]]);
  assert.match(closeForm(hive, {}, { ghost: "x" }).problems[0]!, /no question ghost/);
});
test("Three points of view: the two that are compared don't wait for the third", () => {
  const kit = { id: "ward", version: "1.0.0", items: [{ id: "q", text: "Q" }], scales: [{ id: "n", default: true, options: [1, 2, 3].map(n => ({ value: n, label: `${n}`, points: n })) }], comparison: { direction: { value: "patient", minus: "nurse" } }, organization: { roles: ["nurse", "patient", "family"].map(id => ({ id, label: id })), perspectives: ["nurse", "patient", "family"].map(id => ({ id, label: id, role: id })) } } as Template;
  const r = compare(kit, { id: "c", submissions: [{ perspective: "nurse", state: "submitted", answers: { q: 1 } }, { perspective: "patient", state: "submitted", answers: { q: 3 } }] });
  assert.deepEqual([r.status, r.rows[0]!.gap], ["compared", 2]);
});
test("What changed: words are words, and anything unsure counts as meaning", () => {
  const kinds = (change: (t: any) => void) => { const n = structuredClone(hive); change(n); return whatChanged(hive, n).map(c => c.kind); };
  assert.deepEqual([kinds(t => { t.items[0].text = "Quiet?"; }), kinds(t => { t.identity = { name: "Hives" }; }), kinds(t => { t.sections[0].name = "The bees"; }), kinds(t => { t.scales[0].options[0].label = "Poor"; })].map(k => [...new Set(k)]), [["wording"], ["wording"], ["wording"], ["meaning"]]);
  for (const change of [(t: any) => { t.items.pop(); }, (t: any) => { t.sections[0].weight = 40; }, (t: any) => { t.scales[0].options[1].points = 3; }, (t: any) => { t.privacy = { minGroup: 9 }; }, (t: any) => { t.items[0].mustHave = true; }, (t: any) => { t.rules[0].enabled = false; }]) assert(kinds(change).includes("meaning"));
});
test("A record with a misspelled or missing part is refused", () => {
  assert.match(checkRecord("action", { project: "p", text: "Do it", source: "own", onwer: "Me" })[0]!.message, /Did you mean "owner"/);
  assert.match(checkRecord("finding", { project: "p", observation: "x" })[0]!.message, /"sources" is missing/);
  assert.match(checkRecord("action", { project: "p", text: "x", source: "own", due: "2026-02-30" })[0]?.message ?? "", /real date/);
});

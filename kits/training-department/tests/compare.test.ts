// The comparison and priority tests, read from expected-results.md and regression/priority-cases.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canClaimChange, canOpen, compare, decideSuggestion, defaultOrder, judge, orderOf, priority, programCoverage } from "../../../engine/src/index.ts";
import type { Action, Answers, Collection, Comparison, Item, Row, Submission, Template } from "../../../engine/src/index.ts";
import { between, bullets, cover, json, read, section, tableRows } from "../../../tools/kit-docs.ts";

const at = (f: string) => new URL("../" + f, import.meta.url);
const kit: Template = json(at("template.json")), doc = read(at("expected-results.md")), rules = read(at("regression/priority-cases.md")), demo = json(at("demo-data.json"));
const event = (id: string): Collection & { action?: Action } => demo.events.find((e: Collection) => e.id === id);
const program: Collection[] = json(at("regression/demo-program.json")).instructors.map((p: any) => ({ id: p.label, scope: "full", submissions: ["observer", "self"].filter(k => p[k]).map(k => ({ perspective: k, ...p[k] })) }));
const visits: { met: number; of: number }[] = demo.followUps.map((f: object) => { const m = Object.values(f).map(v => String(v).match(/^(\d+) of (\d+)$/)).find(Boolean); return { met: m ? Number(m[1]) : null, of: m ? Number(m[2]) : null }; });
const side = (perspective: string, answers: Answers, more: Partial<Submission> = {}): Submission => ({ perspective, state: "submitted", answers, ...more });
const pair = (id: string, observer: string, self: string) => compare(kit, { id: "T", scope: "full", submissions: [side("observer", { [id]: observer }), side("self", { [id]: self })] });
const row = (r: Comparison, id: string): Row => r.rows.find(x => x.id === id)!;
const names = (r: Row) => r.findings.map(f => f.finding), same = (got: unknown, want: unknown) => assert.deepEqual(got, want);

const E1 = event("E1"), r1 = compare(kit, E1), E2 = event("E2"), r2 = compare(kit, E2), action = E2.action!;
const results = program.map(p => ({ label: p.id, result: compare(kit, p) }));
const lead = (label: string) => results.find(r => r.label === label)!.result;

const PHRASES: Record<string, (r: Row) => boolean> = {
  "Aligned strength": r => names(r).includes("aligned") && names(r).includes("shared-strength"),
  "Aligned": r => names(r).includes("aligned"),
  "Discuss": r => names(r).includes("discuss"),
  "Investigate": r => names(r).includes("investigate"),
  "Higher self-rating": r => r.gap! > 0,
  "Lower self-rating": r => r.gap! < 0,
  "Open both accounts": r => r.raw.observer !== null && r.raw.self !== null && Math.abs(r.gap!) >= 2,
  "Meets standard": r => r.responses.length === 2 && r.responses.every(x => x.response === "Meets standard"),
  "The support request on this item stays visible": r => r.supportRequests.length === 1 && r.alwaysVisible,
  "Shared development need": r => names(r).includes("shared-development-need"),
  "Recommended, not auto-assigned": r => r.findings.some(f => f.autoAssign === false),
  "Evidence gap": r => names(r).includes("evidence gap"),
  "Observation outstanding": r => r.responses.some(x => x.response === "Observation outstanding"),
  "No number shown": r => r.gap === null,
  "Immediate management review, plus a high-priority investigation": r => r.responses.some(x => x.response === "Immediate management review") && names(r).includes("high-priority investigation"),
  "Always visible": r => r.alwaysVisible,
  "Applicability disagreement": r => names(r).includes("applicability disagreement"),
  "Justification required": r => r.needs.some(n => n.need === "justification" && n.required),
};
const e1Doc = section(doc, "## Event E1: side-by-side comparison"), table = tableRows(e1Doc);
test("The document lists every shared item", () => assert.equal(table.length, r1.rows.length));
for (const [name, observer, self, gap, finding] of table) test(`Side by side: ${name}`, () => {
  const r = row(r1, name!.split(" ")[0]!);
  same([r.raw.observer, r.raw.self, r.gap], [observer, self, gap === "none" ? null : Number(gap)]);
  for (const phrase of finding!.split(/\.\s+|\.$/).filter(Boolean)) { assert(PHRASES[phrase], `No test covers "${phrase}"`); assert(PHRASES[phrase](r), `"${phrase}" is not true`); }
});

// The two OLD demo rules, rebuilt here only to prove the recorded disagreement.
const old = (r: Comparison) => r.rows.filter(x => x.paired).map(x => ({ id: x.id, c: Boolean(x.item.critical), o: x.points.observer!, s: x.points.self!, g: Math.abs(x.gap!) }));
type Old = ReturnType<typeof old>[number];
const worst = (x: Old) => x.c && (x.o === 1 || x.s === 1);
const oldDashboard = (r: Comparison) => old(r).filter(x => worst(x) || x.o <= 2 || x.s === 1 || x.g >= 2).sort((a, b) => Number(worst(b)) - Number(worst(a)) || Number(b.o === 1) - Number(a.o === 1) || b.g - a.g)[0]?.id;
const oldPage = (r: Comparison) => { const rows = old(r); return (rows.find(worst) || rows.sort((a, b) => b.g - a.g || a.o - b.o)[0])?.id; };
const documented = tableRows(section(rules, "## Results: where they disagree"));
for (const [label, dashboard, page, single] of documented) test(`Lead item: ${label}`, () => {
  const r = lead(label!);
  assert.equal(r.lead?.id || "waiting for both", /^\d/.test(single!) ? single!.split(/[ ,]/)[0] : single);
  if (!r.lead) return;
  const x = row(r, r.lead.id), gap = single!.match(/gap ([+-]\d)/);
  if (gap) assert.equal(x.gap, Number(gap[1]));
  for (const [, who, n] of single!.matchAll(/(self|observer) (\d)/g)) assert.equal(x.raw[who!], n);
  if (/critical/.test(single!)) assert.equal(x.item.critical, true);
  same([oldDashboard(r), oldPage(r)], [dashboard!.split(/[ ,]/)[0], page!.split(/[ ,]/)[0]]);
});

const open = (c: Collection, role: string, as: string, p: string) => canOpen(kit, c, { role, as }, p);
cover(bullets(e1Doc), {
  "Subjects with at least one valid pair": () => same(programCoverage([r1]), { paired: 1, total: 1 }),
  "Eligible shared items paired": () => { same(r1.coverage, { paired: 16, eligible: 18 }); same(r1.rows.filter(r => !r.paired).map(r => r.id), ["4.2", "6.1"]); },
  "No overall average is shown": () => same(Object.keys(r1).filter(k => /average|mean|overall|score/i.test(k)), []),
  "No agreed": () => assert(r1.rows.every(r => Object.keys(r.points).join() === "observer,self")),
  "Neither submission is visible": () => {
    same([open(E1, "manager", "form", "self"), open(E1, "instructor", "form", "observer")], [false, false]);
    const released = { ...E1, released: true };
    same([open(released, "manager", "form", "self"), open(released, "instructor", "form", "observer")], [true, true]);
    same([open(E1, "manager", "review", "self"), open(E1, "instructor", "review", "observer")], [true, false]);
    assert.equal(open(program.find(p => p.id === "I11")!, "manager", "review", "self"), false);
  },
});
cover(bullets(section(doc, "## Event E2 and follow-up")), {
  "Visit 1, item 3.3": () => { const r = row(r2, "3.3"); same([r.raw.observer, r.raw.self, r.gap, names(r).includes("investigate")], ["2", "4", 2, true]); },
  "Action completed, no new observation": () => { const j = judge(action); same([j.done, j.target], [true, "unverified"]); },
  "Visit 2 shows 4 of 4": () => { const j = judge(action, visits[0]); same([j.target, j.next], ["met", ["close", "adjust", "continue"]]); },
  "Visit 2 shows 3 of 4": () => assert.equal(judge(action, visits[1]).target, "missed"),
  "Visit 2 has not enough evidence": () => assert.equal(judge(action, visits[2]).target, "inconclusive"),
  "Any later report": () => same([canClaimChange(action, visits[0]), canClaimChange({ ...action, baseline: { met: 1, of: 4 } }, visits[0])], [false, true]),
});
cover(bullets(section(doc, "## The 12-instructor demo program")), {
  "Paired instructors": () => same(programCoverage(results.map(r => r.result)), { paired: 9, total: 12 }),
  "Each instructor's lead item": () => assert.equal(results.filter(r => r.result.lead).length, 9),
  "The 4 instructors where": () => same(results.filter(r => r.result.lead && oldDashboard(r.result) !== oldPage(r.result)).map(r => r.label), ["I1", "I2", "I3", "I5"]),
});
cover(bullets(section(doc, "## Cases from the v3 brief")), {
  "Critical item rated 1, and the second": () => { const r = compare(kit, { id: "T", scope: "full", submissions: [side("observer", { "5.1": "1" })] }), x = row(r, "5.1"); same([r.status, r.lead, r.urgent.map(u => u.id), x.gap, x.responses[0]?.response], ["waiting", null, ["5.1"], null, "Immediate management review"]); },
  "Both rate 2, and the minimum is 3": () => same(names(row(pair("3.3", "2", "2"), "3.3")), ["aligned", "shared-development-need"]),
  "Both rate 4": () => same(names(row(pair("3.3", "4", "4"), "3.3")), ["aligned", "shared-strength"]),
  "4 and 2, then reversed": () => same([["2", "4"], ["4", "2"]].map(([o, s]) => { const r = row(pair("3.3", o!, s!), "3.3"); return [r.gap, names(r)[0], r.raw.observer, r.raw.self]; }), [[2, "investigate", "2", "4"], [-2, "investigate", "4", "2"]]),
  "A draft, an incompatible scale": () => {
    const secret = "PRIVATE NOTE", out = [{ state: "draft" }, { scale: "b" }, { event: "X" }].map(more => compare(kit, { id: "T", scope: "full", scale: "a", submissions: [side("observer", { "3.3": "2" }), side("self", { "3.3": "4" }, { evidence: { "3.3": secret }, ...more })] }));
    same(out.map(r => [r.lead, r.coverage.paired, r.excluded[0]!.reason]), [[null, 0, "Not sent yet."], [null, 0, "Uses a different answer scale."], [null, 0, "Belongs to a different event."]]);
    assert(out.every(r => !JSON.stringify(r).includes(secret) && row(r, "3.3").raw.self === null));
  },
  "Overlapping triggers": () => same(pair("5.1", "1", "4").ranked[0]!.reasons.map(x => x.tier), [1, 3]),
  "AI turned off": () => same(compare(kit, E1), r1),
  "An AI suggestion is rejected": () => assert.equal(decideSuggestion({ text: "My own words" }, "A suggestion", "reject").text, "My own words"),
});
cover([...bullets(between(rules, "**Program figures", "## The single rule")), ...bullets(between(rules, "**What changes from the demo", "## Other findings"))], {
  "Paired instructors": () => same(programCoverage(results.map(r => r.result)), { paired: 9, total: 12 }),
  "I1 leads with 3.3": () => assert.equal(lead("I1").lead?.id, "3.3"),
  "I5 leads with the safety item": () => assert.equal(lead("I5").lead?.id, "5.1"),
  "I9 leads with 4.1": () => { const r = lead("I9"); assert.equal(r.lead?.id, "4.1"); assert(r.ranked.some(x => x.tier === 1 && x.id === "3.1")); },
  "I10, I11 and I12 are not paired": () => same(["I10", "I11", "I12"].map(l => lead(l).status), ["waiting", "waiting", "waiting"]),
});

test("The template's order is the same as PACT's default", () => {
  const strip = (o: ReturnType<typeof defaultOrder>) => ({ tiers: o.tiers.map(({ tier, when }) => ({ tier, when })), ties: o.ties });
  same(strip(orderOf(kit)!), strip(defaultOrder("observer")));
});
test("Ties: larger gap, then lower reference rating, then list order", () => {
  const items: Item[] = ["a", "b", "c"].map((id, i) => ({ id, order: i + 1, critical: false })), ids = (r: Record<string, Record<string, number>>) => priority(items, r, orderOf(kit)!).map(x => x.id);
  same(ids({ a: { observer: 2, self: 4 }, b: { observer: 1, self: 4 } }), ["b", "a"]);
  same(ids({ a: { observer: 4, self: 2 }, b: { observer: 2, self: 4 } }), ["b", "a"]);
  same(ids({ b: { observer: 2, self: 4 }, c: { observer: 2, self: 4 }, a: { observer: 2, self: 4 } }), ["a", "b", "c"]);
});

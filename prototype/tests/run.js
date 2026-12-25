// The self-test. The expected answers are read from the example's own documents
// (expected-results.md and regression/priority-cases.md), not typed in again here.
// A line in those documents that no test covers counts as a FAILURE, so nothing is skipped quietly.
// This file may name example items. The application code in prototype/src may not.
import { compare, priority, suppress, filterIsSafe, orderOf, defaultOrder, programCoverage, canOpen, judge, canClaimChange, decideSuggestion, byUrgency, scoreOne, officialOf, levelRule, levelOf, questionsFor, runBrief, changeCard, sampleChange, validateTemplate, teamColumns, tallyOf, sumOf, columnScores } from "../src/logic.js";
import { formsOf, formScreen, collectHome, collectActs, collectInputs } from "../src/collect.js";
import { keeper } from "../src/keep.js";
import { queueView, compareView, coachingView, setupView, totalsView, compareActs, compareInputs, numbers, mayOpen, subjects } from "../src/compare.js";
import { resultsView, reviewView, themesView, ownView, dashboardView, groupReport, resultActs } from "../src/results.js";
import { unitsView, differView, differences, reportsView, teamReport, teamReports, teamActs } from "../src/teams.js";
import { unitsOf, answersIn, officialPair, openUnit } from "../src/units.js";
import { waysView, surveyView, applyChange, buildActs } from "../src/build-screens.js";
import { whatIsSent, aiView, aiActs } from "../src/ai.js";
import { copyView, updatesView, setupActs } from "../src/setup.js";
import { nextStep, helpKeys, helpFor } from "../src/help.js";
import { answersText } from "../src/review.js";
import { fromText, fromRows, readTable, kindFrom } from "../src/upload.js";
import { ruleChanged, notesFrom, blankTest } from "../src/owner-test.js";
import { planView, planActs } from "../src/plan.js";
import { blankAnswers, toTemplate, toAnswers, readFile, projectId, emptyParts, beforePublishing } from "../src/start.js";

const plain = s => s.replace(/\*\*/g, "").replace(/−/g, "-").trim();
const tableRows = text => text.split("\n").filter(l => /^\|/.test(l)).map(l => l.split("|").slice(1, -1).map(plain)).filter(c => !/^[-: ]+$/.test(c[0]));
function section(text, heading) {
  const start = text.indexOf(heading);
  if (start < 0) throw new Error(`The document has no section "${heading}"`);
  const rest = text.slice(start + heading.length), end = rest.search(/\n## /);
  return end < 0 ? rest : rest.slice(0, end);
}
const bullets = text => text.split("\n").filter(l => /^- /.test(l)).map(l => plain(l.slice(2)));
const say = v => (typeof v === "string" ? v : JSON.stringify(v));

export function runTests(kits) {
  const results = [];
  let group = "";
  const check = (name, got, want) => results.push({ group, name, pass: say(got) === say(want), got: say(got), want: say(want) });
  const skip = (name, why) => results.push({ group, name, pass: true, skip: why });
  const guard = (name, fn) => { try { fn(); } catch (e) { results.push({ group, name, pass: false, got: `Error: ${e.message}`, want: "no error" }); } };

  const kit = kits.find(k => k.docs.priority);
  const t = kit.template, items = t.items, find = id => kit.collections.find(c => c.id === id || c.label === id);
  const side = (id, state, answers, more = {}) => ({ perspective: id, state, answers, ...more });
  // One made-up pair on a chosen item. "observer" is the reference side, "self" the other.
  const pair = (id, observer, self, more = {}) => ({ id: "T", scope: "full", submissions: [side("observer", "submitted", { [id]: observer }), side("self", "submitted", { [id]: self })], ...more });
  const row = (result, id) => result.rows.find(r => r.id === id);
  const names = r => r.findings.map(f => f.finding);

  // ---- 1. The side-by-side table ----
  const E1 = find("E1"), r1 = compare(t, E1);
  // Every phrase the document uses, and what the shared logic must say for it to be true.
  const PHRASES = {
    "Aligned strength": r => names(r).includes("aligned") && names(r).includes("shared-strength"),
    "Aligned": r => names(r).includes("aligned"),
    "Discuss": r => names(r).includes("discuss"),
    "Investigate": r => names(r).includes("investigate"),
    "Higher self-rating": r => r.gap > 0,
    "Lower self-rating": r => r.gap < 0,
    "Open both accounts": r => r.raw.observer !== null && r.raw.self !== null && Math.abs(r.gap) >= 2,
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
  group = "Side-by-side comparison";
  const e1Doc = section(kit.docs.expected, "## Event E1: side-by-side comparison");
  const table = tableRows(e1Doc).slice(1);
  check("The document lists every shared item", table.length, r1.rows.length);
  for (const [name, observer, self, gap, finding] of table) guard(name, () => {
    const r = row(r1, name.split(" ")[0]);
    check(`${name}: both ratings and the gap`, [r.raw.observer, r.raw.self, r.gap === null ? "none" : r.gap], [observer, self, gap === "none" ? "none" : Number(gap)]);
    for (const phrase of finding.split(/\.\s+|\.$/).filter(Boolean)) {
      const test = PHRASES[phrase];
      check(`${name}: "${phrase}"`, test ? (test(r) ? "true" : "not true") : "no test covers this phrase", "true");
    }
  });

  // ---- 2. The 12-row program ----
  group = "Demo program, one lead item each";
  const priorityDoc = tableRows(section(kit.docs.priority, "## Results: where they disagree")).slice(1);
  const program = priorityDoc.map(([label, dashboard, page, single]) => ({ label, dashboard, page, single, result: compare(t, find(label)) }));
  for (const p of program) {
    const lead = p.result.lead?.id || "waiting for both";
    check(`${p.label} leads with`, lead, /^\d/.test(p.single) ? p.single.split(/[ ,]/)[0] : p.single);
    const gap = p.single.match(/gap ([+-]\d)/);
    if (gap) check(`${p.label} gap, with its direction`, row(p.result, lead).gap, Number(gap[1]));
    for (const [, who, n] of p.single.matchAll(/(self|observer) (\d)/g)) check(`${p.label} ${who} rating`, row(p.result, lead).raw[who], n);
    if (/critical/.test(p.single)) check(`${p.label} lead is a critical item`, row(p.result, lead).item.critical, true);
  }

  // The two OLD demo rules, rebuilt here only to prove the recorded disagreement. No screen uses them.
  const oldRows = r => r.rows.filter(x => x.paired).map(x => ({ id: x.id, c: x.item.critical, o: x.points.observer, s: x.points.self, g: Math.abs(x.gap) }));
  const oldDashboard = r => oldRows(r).filter(x => (x.c && (x.o === 1 || x.s === 1)) || x.o <= 2 || x.s === 1 || x.g >= 2)
    .sort((a, b) => (b.c && (b.o === 1 || b.s === 1)) - (a.c && (a.o === 1 || a.s === 1)) || (b.o === 1) - (a.o === 1) || b.g - a.g)[0]?.id;
  const oldPage = r => { const rows = oldRows(r); return (rows.find(x => x.c && (x.o === 1 || x.s === 1)) || [...rows].sort((a, b) => b.g - a.g || a.o - b.o)[0]).id; };
  const paired = program.filter(p => p.result.status === "compared");

  // ---- 3. Every bullet in the documents ----
  const E2 = find("E2"), r2 = compare(t, E2), visits = kit.followUps;
  const HANDLERS = {
    "Subjects with at least one valid pair": b => check(b, programCoverage([r1]), { paired: 1, total: 1 }),
    "Eligible shared items paired": b => {
      check(b, r1.coverage, { paired: 16, eligible: 18 });
      check("The two unpaired items", r1.rows.filter(r => !r.paired).map(r => r.id), ["4.2", "6.1"]);
    },
    "No overall average is shown": b => check(b, Object.keys(r1).filter(k => /average|mean|overall|score/i.test(k)), []),
    "No agreed": b => check(b, r1.rows.every(r => Object.keys(r.points).join() === "observer,self"), true),
    "Neither submission is visible": b => {
      const asForm = role => ({ role, as: "form" }), open = (c, who, p) => canOpen(t, c, who, p);
      check(b, [open(E1, asForm("manager"), "self"), open(E1, asForm("instructor"), "observer")], [false, false]);
      check("After release, both sides open", [open({ ...E1, released: true }, asForm("manager"), "self"), open({ ...E1, released: true }, asForm("instructor"), "observer")], [true, true]);
      check("Before release, only the releasing role can review", [open(E1, { role: "manager", as: "review" }, "self"), open(E1, { role: "instructor", as: "review" }, "observer")], [true, false]);
      check("Review stays shut while one side is a draft", open(find("I11"), { role: "manager", as: "review" }, "self"), false);
    },
    "Visit 1, item 3.3": b => { const r = row(r2, "3.3"); check(b, [r.raw.observer, r.raw.self, r.gap, names(r).includes("investigate")], ["2", "4", 2, true]); },
    "Action completed, no new observation": b => { const j = judge(E2.action); check(b, [j.done, j.target], [true, "unverified"]); },
    "Visit 2 shows 4 of 4": b => { const j = judge(E2.action, visits[0]); check(b, [visits[0].met, visits[0].of, j.target, j.next], [4, 4, "met", ["close", "adjust", "continue"]]); },
    "Visit 2 shows 3 of 4": b => check(b, [visits[1].met, visits[1].of, judge(E2.action, visits[1]).target], [3, 4, "missed"]),
    "Visit 2 has not enough evidence": b => check(b, judge(E2.action, visits[2]).target, "inconclusive"),
    "Any later report": b => check(b, [canClaimChange(E2.action, visits[0]), canClaimChange({ ...E2.action, baseline: { met: 1, of: 4 } }, visits[0])], [false, true]),
    "Paired instructors": b => check(b, programCoverage(program.map(p => p.result)), { paired: 9, total: 12 }),
    "Each instructor's lead item": b => check(b, program.filter(p => p.result.lead).length, 9),
    "The 4 instructors where": b => {
      for (const p of paired) check(`${p.label}: the two old rules, as recorded`, [oldDashboard(p.result), oldPage(p.result)], [p.dashboard.split(/[ ,]/)[0], p.page.split(/[ ,]/)[0]]);
      check(b, paired.filter(p => oldDashboard(p.result) !== oldPage(p.result)).map(p => p.label), ["I1", "I2", "I3", "I5"]);
    },
    "Critical item rated 1, and the second": b => {
      const r = compare(t, { id: "T", scope: "full", submissions: [side("observer", "submitted", { "5.1": "1" })] });
      check(b, [r.status, r.urgent.map(u => u.id), row(r, "5.1").gap, row(r, "5.1").responses[0].response], ["waiting", ["5.1"], null, "Immediate management review"]);
    },
    "Both rate 2, and the minimum is 3": b => { const r = row(compare(t, pair("3.3", "2", "2")), "3.3"); check(b, names(r), ["aligned", "shared-development-need"]); },
    "Both rate 4": b => check(b, names(row(compare(t, pair("3.3", "4", "4")), "3.3")), ["aligned", "shared-strength"]),
    "4 and 2, then reversed": b => check(b, [["2", "4"], ["4", "2"]].map(([o, s]) => { const r = row(compare(t, pair("3.3", o, s)), "3.3"); return [r.gap, names(r)[0], r.raw.observer, r.raw.self]; }), [[2, "investigate", "2", "4"], [-2, "investigate", "4", "2"]]),
    "A draft, an incompatible scale": b => {
      const secret = "PRIVATE NOTE", make = more => ({ id: "T", scope: "full", scale: "a", submissions: [side("observer", "submitted", { "3.3": "2" }), side("self", "submitted", { "3.3": "4" }, { evidence: { "3.3": secret }, ...more })] });
      const out = [{ state: "draft" }, { scale: "b" }, { event: "X" }].map(m => compare(t, make(m)));
      check(b, out.map(r => [r.lead, r.coverage.paired, r.excluded[0].reason]), [[null, 0, "Not sent yet."], [null, 0, "Uses a different answer scale."], [null, 0, "Belongs to a different event."]]);
      check("The reason shows no private content", out.some(r => JSON.stringify(r).includes(secret) || row(r, "3.3").raw.self !== null), false);
    },
    "Overlapping triggers": b => { const r = compare(t, pair("5.1", "1", "4")); check(b, r.ranked[0].reasons.map(x => x.tier), [1, 3]); },
    "AI turned off": b => check(b + " (the calculation has no AI input at all, so this runs it twice)", compare(t, E1), r1),
    "An AI suggestion is rejected": b => check(b, decideSuggestion({ text: "My own words" }, "A suggestion", "reject").text, "My own words"),
    "I1 leads with 3.3": b => check(b, program[0].result.lead.id, "3.3"),
    "I5 leads with the safety item": b => check(b, program[4].result.lead.id, "5.1"),
    "I9 leads with 4.1": b => { const r = program[8].result; check(b, [r.lead.id, r.ranked.filter(x => x.tier === 1).map(x => x.id).includes("3.1")], ["4.1", true]); },
    "I10, I11 and I12 are not paired": b => check(b, program.slice(9).map(p => [p.label, p.result.status]), [["I10", "waiting"], ["I11", "waiting"], ["I12", "waiting"]]),
  };
  const cover = (title, text) => {
    group = title;
    for (const b of bullets(text)) guard(b, () => {
      const key = Object.keys(HANDLERS).find(k => b.startsWith(k));
      if (key) HANDLERS[key](b); else check(b, "no test covers this line", "covered");
    });
  };
  cover("Coverage, and what must not happen", e1Doc);
  cover("Follow-up visits", section(kit.docs.expected, "## Event E2 and follow-up"));
  cover("Program totals", section(kit.docs.expected, "## The 12-instructor demo program"));
  cover("Special cases", section(kit.docs.expected, "## Cases from the v3 brief"));
  cover("The single priority rule", kit.docs.priority.slice(kit.docs.priority.indexOf("**Program figures"), kit.docs.priority.indexOf("## The single rule")));
  cover("The single priority rule", kit.docs.priority.slice(kit.docs.priority.indexOf("**What changes from the demo"), kit.docs.priority.indexOf("## Other findings")));

  guard("Tie-breaks", () => {
    const its = ["a", "b", "c"].map((id, i) => ({ id, order: i + 1, critical: false }));
    const ids = ratings => priority(its, ratings, orderOf(t)).map(r => r.id);
    check("Tie: the larger gap goes first", ids({ a: { observer: 2, self: 4 }, b: { observer: 1, self: 4 } }), ["b", "a"]);
    check("Tie: then the lower observer rating", ids({ a: { observer: 4, self: 2 }, b: { observer: 2, self: 4 } }), ["b", "a"]);
    check("Tie: then list order", ids({ b: { observer: 2, self: 4 }, c: { observer: 2, self: 4 }, a: { observer: 2, self: 4 } }), ["a", "b", "c"]);
    const strip = o => ({ tiers: o.tiers.map(({ tier, when }) => ({ tier, when })), ties: o.ties });
    check("The template's order is the same as PACT's default", strip(orderOf(t)), strip(defaultOrder(t.comparison.direction.minus)));
  });

  // ---- 4. Group privacy (these cases are mine; the brief names the function but lists no cases for A1) ----
  group = "Group privacy";
  const hidden = (counts, min) => suppress(counts.map((count, i) => ({ id: "g" + i, label: "G" + i, count, score: 50 })), min);
  check("One person: hidden, and no total", [hidden([1], 2).groups[0], hidden([1], 2).total], [{ id: "g0", label: "G0", hidden: true }, null]);
  check("Two people: shown", hidden([2], 2).groups[0].hidden, false);
  check("Two people, then filtered back to one: refused", [filterIsSafe(2, 2, 2), filterIsSafe(2, 1, 2)], [true, false]);
  check("A filter that leaves only one person out: refused", filterIsSafe(6, 5, 2), false);
  check("One small group: a second is hidden so subtraction fails", hidden([1, 6, 3], 2).groups.map(g => g.hidden), [true, false, true]);
  check("A hidden group keeps no count and no score", JSON.stringify(hidden([4, 9], 5).groups[0]), JSON.stringify({ id: "g0", label: "G0", hidden: true }));
  check("A template cannot go below PACT's floor of 2", hidden([1], 1).groups[0].hidden, true);

  // ---- 5. Every template loads through the same code ----
  group = "Every template";
  for (const k of kits) guard(k.template.identity.name, () => {
    check(`${k.template.identity.name}: loads, with an order only if it compares`, Boolean(orderOf(k.template)), Boolean(k.template.comparison));
    for (const c of k.collections) if (k.template.comparison) compare(k.template, c);
  });

  // ---- 6. Start from scratch (these cases are mine, from the approved mock-up and docs/v3/MODULARITY.md) ----
  group = "Start from scratch";
  guard("Start from scratch", () => {
    const SHARED = ["schema", "id", "version", "status", "note", "identity", "terms", "organization", "privacy", "stages", "scales", "sections", "items", "forms", "collection", "measures", "rules", "comparison", "briefs", "reports", "actions", "content", "modules"];
    const empty = toTemplate(blankAnswers(), "my-project");
    check("Empty stays empty: no roles, scales, rules, questions or plan", empty, { schema: "pact-template/0.3", id: "my-project", version: "0.1.0", status: "draft", identity: { name: "Untitled project" }, items: [] });
    check("All five empty steps are listed", [...new Set(emptyParts(blankAnswers()).map(x => x[0]))], ["about", "who", "how", "questions", "after"]);

    // Every combination of who, how and afterward: 5 x 6 x 32.
    const AFTER = ["themes", "flag", "plan", "again", "verbatim"], bad = { shape: [], trip: [], crash: [] };
    let combinations = 0;
    for (const who of ["", "anon", "roles", "sides", "verbatim"]) for (const how of ["", "words", "scale", "yes", "mix", "verbatim"]) for (let bits = 0; bits < 32; bits++) {
      combinations++;
      const a = { ...blankAnswers(), topic: "Subject", decision: "Choice", who, how, names: ["One", "Two"], questions: ["First?", "Second?"], after: AFTER.filter((_, i) => bits & (1 << i)), verbatim: { who: " a  b\n", how: "\"c\" <d>", after: "é" } };
      const name = `${who}/${how}/${bits}`, t2 = toTemplate(a, "my-subject"), back = toAnswers(t2);
      if (Object.keys(t2).some(k => !SHARED.includes(k))) bad.shape.push(name);
      if (back.who !== who || back.how !== how || back.after.join() !== a.after.join() || (who === "verbatim" && back.verbatim.who !== a.verbatim.who) || !readFile(JSON.stringify(t2, null, 2)).answers) bad.trip.push(name);
    }
    check("Every combination of choices was tried", combinations, 960);
    check("All of them use only the shared sections", bad.shape, []);
    check("All of them save and load back the same, client's words included", bad.trip, []);

    const words = "Everyone who \"sings\" <i>or helps</i>,\n  but not the board. ";
    const v = { ...blankAnswers(), who: "verbatim", verbatim: { who: words, how: "", after: "" } };
    check("The client's words are kept character for character", readFile(JSON.stringify(toTemplate(v, "my-x"))).answers.verbatim.who, words);
    check("The client's words never become a setting", [toTemplate(v, "my-x").organization, toTemplate(v, "my-x").privacy, beforePublishing(v)[0]].map(x => x || "none"), ["none", "none", "Choose settings that match the client's words: who answers"]);
    check("Verbatim picked, but no words: listed as empty", emptyParts({ ...v, verbatim: { who: "  ", how: "", after: "" } }).some(x => x[0] === "who"), true);

    const good = toTemplate({ ...blankAnswers(), topic: "A" }, "my-a");
    check("Refused: a damaged file, a sample, an unknown section, a changed value", ["{", "null", JSON.stringify(t), JSON.stringify({ ...good, extra: 1 }), JSON.stringify({ ...good, items: "x" }), JSON.stringify({ ...good, id: "<b>" })].map(f => Boolean(readFile(f).problem)), [true, true, true, true, true, true]);
    check("Two projects on one subject get different ids", projectId({ ...blankAnswers(), topic: "Época nueva" }, ["my-epoca-nueva"]), "my-epoca-nueva-2");
    check("Two roles with one name stay two roles", toTemplate({ ...blankAnswers(), who: "roles", names: ["Lead", "Lead"] }, "my-x").organization.roles.map(r => r.id), ["lead", "lead-2"]);
    const own = JSON.stringify(toTemplate({ ...blankAnswers(), topic: "Zzz", who: "anon", how: "words", questions: ["Yyy?"], after: ["themes"] }, "my-zzz")).toLowerCase();
    check("Nothing is borrowed from a sample", kits.flatMap(k => Object.values(k.template.terms || {})).filter(w => own.includes(String(w).toLowerCase())), []);
  });

  // ---- 7. Scores: the example's own list of scoring tests ----
  const words = html => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  const fresh = k => { const c = JSON.parse(JSON.stringify(k)); c.ui = {}; c.demo ||= {}; return c; };
  const ctxFor = (k, role = "owner") => ({ kit: k, state: { role }, samples: kits, tour: () => false, draw() {}, leave() {}, common: { helper: { requests: [{ id: "note", ask: "", setting: "intro", text: "Hello.", does: "" }, { id: "safe", ask: "", setting: "minGroup", text: "", does: "" }, { id: "no", ask: "", setting: null, text: "", does: "" }] }, file: { text: "Discuss.", good: "", bad: "" }, addon: { id: "chart", name: "Chart", version: "1.0.0", bars: [["a", 1]], needs: [], may: [], mayNot: [], tests: [] } }, link: () => "#", open() {} });
  const scored = kits.find(k => k.docs.expected?.includes("## The 14 scoring tests"));
  if (scored) guard("Scores", () => {
    group = "Scores and score levels";
    const st = scored.template, fill = (v, more = {}) => ({ ...Object.fromEntries(st.items.map(i => [i.id, v])), ...more }), run = (a, stage = "run") => scoreOne(st, a, stage), part = (x, id) => x.sections.find(q => q.id === id);
    const must = st.items.filter(i => i.mustHave).map(i => i.id);
    const T = {
      1: n => { const x = run(fill("2")); check(n, [x.overall, x.level, x.questions], [100, "green", 33]); },
      2: n => { const x = run(fill("1")); check(n, [x.overall, x.level, x.teams.filter(q => q.level === "red").length], [50, "yellow", 0]); },
      3: n => { const x = run(fill("x")); check(n, [x.overall, x.level, x.fixes.length, x.fixes.every(f => f.text.startsWith("Find out"))], [0, "red", 33, true]); },
      4: n => { const x = run(fill("2", { A1: "0" })); check(n, [part(x, "A").score * 15 / 100, Math.round(x.overall), x.level, x.reasons[0].because], [12, 97, "yellow", ["A1"]]); },
      5: n => { const x = run(fill("2"), "none"); check(n, [x.questions, x.overall, x.level, st.items.filter(i => i.hiddenAt).map(i => i.id)], [30, 100, "green", ["C6", "F2", "F3"]]); },
      6: n => { const x = run(fill("2", { B1: "0" })); check(n, [(part(x, "B").score * 20 / 100).toFixed(1), Math.round(x.overall), x.level], ["17.1", 97, "green"]); },
      7: n => { const x = run(fill("2", { D2: "0", D3: "0", D4: "0" })); check(n, [x.overall >= 80, x.level, x.reasons.at(-1).because], [true, "yellow", ["Parts"]]); },
      8: n => check(n, [79.96, 80, 49.99, 50].map(v => levelOf(levelRule(st), v)), ["yellow", "green", "red", "yellow"]),
      9: n => { const x = run({ ...fill("2"), D3: undefined }); check(n, [x.complete, x.overall, x.missing], [false, null, ["D3"]]); },
      10: n => { check(n, run(fill("2", { F1: "1", C2: "0", B2: "0", A2: "0", A3: "1", D2: "0" })).fixes.slice(0, 5).map(f => f.id), ["F1", "C2", "A2", "D2", "B2"]);
        const x = run(fill("2", { F1: "1", C2: "0", A2: "1", A1: "0" })).fixes; check("Fix order: must-haves in question order, then most points lost", x.map(f => f.id), ["A1", "F1", "C2", "A2"]); },
      11: n => check(n, [must, st.sections.reduce((a, q) => a + q.weight, 0)], [["A1", "C1", "D1", "E1", "E2", "F1"], 100]),
    };
    for (const line of section(scored.docs.expected, "## The 14 scoring tests").split("\n").filter(l => /^\d+\. /.test(l)).map(plain)) { const n = parseInt(line, 10); if (T[n]) guard(line, () => T[n](line)); else skip(line, "Result codes belong to the real engine (Phase 2)."); }
    group = "Team reports and privacy";
    let seed = 7; const any = () => "210x"[(seed = (seed * 1103515245 + 12345) % 2147483648) >> 16 & 3], answers = f => Object.fromEntries(st.items.map(i => [i.id, f(i)]));
    const form = (role, f = any, stage = "run") => ({ role, stage, date: "2026-12-03", name: "SECRET NAME", notes: { A1: "SECRET NOTE" }, answers: answers(f) });
    const kitWith = responses => { const x = fresh(scored); x.demo.units = [{ id: "u", name: "<img src=x> & Sons" }]; x.demo.responses = responses; return x; };
    const every = x => teamReports(st).map(r => teamReport(x, r)), R = {
      "511 team-size": b => {
        let runs = 0; const bad = [];
        for (let sm = 0; sm < 2; sm++) for (let m = 0; m < 4; m++) for (let te = 0; te < 4; te++) for (let ad = 0; ad < 4; ad++) for (let pa = 0; pa < 4; pa++) {
          const l = Object.entries({ sm, gm: m, te, ad, pa }).flatMap(([role, n]) => Array.from({ length: n }, () => form(role)));
          if (!l.length) continue;
          const g = teamColumns(st, l), staff = g.columns.filter(c => !c.official); runs++;
          if (!staff.every(c => c.people.length > 1) || g.count + g.hidden !== l.length || g.hidden > 1 || (g.hidden && staff.length)) bad.push([sm, m, te, ad, pa]);
          if (st.items.some(i => { const x = sumOf(st, g.columns, i); return x && x.total !== g.columns.reduce((n, c) => n + (tallyOf(st, c, i) || []).reduce((a, v) => a + v, 0), 0); })) bad.push("tally");
          if (g.columns.length && runs % 40 === 0 && every(kitWith(l)).some(h => /SECRET|NaN|undefined|null%/.test(h))) bad.push("leak");
        }
        check(b, [runs, bad], [511, []]);
      },
      "Mixed stages": b => { const l = [form("sm"), form("te"), form("te", any, "none"), form("ad"), form("ad")], g = teamColumns(st, l), f2 = st.items.find(i => i.id === "F2"); check(b, [tallyOf(st, g.columns.find(c => c.people[0].role === "te"), f2), sumOf(st, g.columns, f2).total, /Check the stage/.test(reportsView(ctxFor(kitWith(l))))], [null, 3, true]); },
      "Averages equal": b => { const l = [form("sm"), form("te"), form("te"), form("te")], c = teamColumns(st, l).columns[1], s = columnScores(st, [c]), each = l.slice(1).map(x => scoreOne(st, x.answers, x.stage)), avg = f => each.reduce((n, x) => n + f(x), 0) / 3; check(b, [s.overall - avg(x => x.overall), ...s.teams.map((x, i) => x.score - avg(y => y.teams[i].score)), s.meters[0].score - avg(x => x.meters[0].score)].every(d => Math.abs(d) < 1e-6), true); },
      "The facts section": b => { const h = every(kitWith([form("sm"), form("te"), form("te"), form("ad")])), same = h.map(x => x.slice(x.indexOf("The full facts"))); check(b, [new Set(same).size, h.some(x => x.includes("<img") || /SECRET/.test(x))], [1, false]); },
    };
    for (const b of bullets(section(scored.docs.expected, "## Report privacy tests"))) guard(b, () => { const key = Object.keys(R).find(x => b.startsWith(x)); if (key) R[key](b); else check(b, "no test covers this line", "covered"); });
    const lone = kitWith([form("sm"), form("gm", () => "2"), form("ad", () => "0")]), loneText = words(resultsView(ctxFor(lone)));
    check("A named person joined with one staff member isn't listed alone, so nobody can subtract", [/Counted with a team/.test(loneText), /General Manager or Dealer Principal, /.test(loneText)], [true, false]);

    group = "Several places";
    const many = fresh(scored), cm = ctxFor(many); cm.open = () => {};
    check("Each made-up place has the level it is meant to show", unitsOf(many).map(u => officialPair(many, answersIn(many, u)).score.level), ["yellow", "green", "red", "yellow"]);
    check("Only the first form of a place counts as the first check", unitsOf(many).map(u => Boolean(officialPair(many, answersIn(many, u)).before)), [true, true, false, false]);
    check("The page of every place counts them by level", /1 ✓ Green 2 ! Yellow 1 ✕ Red 0 No official score/.test(words(unitsView(cm))), true);
    planActs["plan-top"](cm); teamActs["unit-open"](cm, "demo"); const other = words(resultsView(cm)); planView(cm);
    check("Opening another place changes the results, and keeps each plan apart", [/Demo Motors/.test(other), many.ui.plan.tasks.length], [true, 0]);
    openUnit(many, "sample"); check("Coming back finds the first plan as it was", [many.ui.plan.tasks.length, many.ui.plan.tasks[0].must], [5, true]);
    const seen = teamColumns(st, answersIn(many)), gaps = differences(st, seen.columns, st.items); check("Not sure alone never makes a gap", differences(st, teamColumns(st, [form("sm", () => "2"), form("te", () => "x"), form("te", () => "x")]).columns, st.items).big.length, 0);
    check("Big gaps come first, and the page shows them", [gaps.big.length > 0, gaps.big.every(r => r.gap >= 60), words(differView(cm)).includes(gaps.big[0].item.text)], [true, true, true]);
    collectActs["form-open"](cm, "te"); check("The first page explains the process and fills in the place", [/The video MPI loop/.test(formScreen(cm)), /Sample Motors/.test(formScreen(cm))], [true, true]);
    collectActs["form-demo"](cm); const before = answersIn(many).length; collectActs["form-send"](cm); const sentPage = words(formScreen(cm));
    check("After sending, a person sees their own result and who is official", [/Your result/.test(sentPage), /This is your view\. The official score comes from the Service Manager's answers/.test(sentPage), answersIn(many).length - before, answersIn(many, unitsOf(many)[1]).length], [true, true, 1, 9]);
    collectActs["form-clear"](cm, "te"); collectActs["form-open"](cm, "te"); collectInputs["form-answer"](cm, "A1", "2"); collectActs["form-send"](cm); check("With an answer missing there is no score", /No score yet/.test(words(formScreen(cm))), true);
    check("Staff roles can't open anyone's results", ["te", "ad", "pa", "pm"].map(role => ["units", "results", "differ", "reports", "review"].some(v => mayOpen(many, role, v))), [false, false, false, false]);
    check("The tour's steps point at real roles, places, questions and forms", many.demo.tour.every(s => (s.role === "owner" || st.organization.roles.some(r => r.id === s.role)) && unitsOf(many).some(u => u.id === s.unit) && (!s.item || st.items.some(i => i.id === s.item)) && (!s.form || st.organization.roles.some(r => r.id === s.form))), true);
    group = "Scores and score levels";
    for (const b of bullets(section(scored.docs.expected, "## Demo stores")).filter(b => !/^(Green|Yellow|Red):/.test(b))) skip(b, "Needs the private original's answers, so it runs in Phase 2.");

    group = "The five review tests";
    const k = fresh(scored), c = ctxFor(k), H = {
      "Changing the stage": b => check(b, ["none", "run"].map(stage => questionsFor(st, { stage }).length), [30, 33]),
      "Compare across stages": b => { const html = words(reviewView(c)); check(b, [/Only the 30 questions both rounds share/.test(html), /The 3 that come later/.test(html)], [true, true]); },
      "A shared report with one staff response": b => {
        const show = n => { resultActs["r-people"](c, n); return words(reviewView(c)).split("Test 3 of 5")[1].split("Test 4 of 5")[0]; }, seen = x => /average|2 people \D*Exported/.test(x);
        check(b, [seen(show("1")), seen(show("2")), seen(show("back"))], [false, true, false]);
      },
      "Changing a rule leaves old reports": b => { resultActs["r-best"](c, "95"); const [, x] = words(reviewView(c)).split("Test 4 of 5"), [f, l] = x.split("Test 5 of 5")[0].split("Live view"); check(b, [/meant 80 or more/.test(f), /means 95 or more/.test(l), st.rules[0].bands[0].from], [true, true, 80]); },
      "Old live results have no template version": b => skip(b, "Needs the live tool's stored results (Phase 2)."),
    };
    for (const b of bullets(section(scored.docs.expected, "## New checks PACT adds"))) guard(b, () => { const key = Object.keys(H).find(x => b.startsWith(x)); if (key) H[key](b); else check(b, "no test covers this line", "covered"); });
    check("Advice with no source is flagged", /No source/.test(words(reviewView(c))), true);
    check("The newest form from the named role is official", officialOf(st, scored.demo.responses).date, "2026-12-04");
    check("A group of one never shows its number, alone or by subtraction", groupReport(k, scored.demo.responses).groups.map(g => [g.label, g.hidden, "count" in g]), [["Technician", false, true], ["Advisor", true, false], ["Parts team member", true, false]]);
  });

  // ---- 8. Comments, with no scores ----
  const open = kits.find(k => k.demo?.rounds);
  if (open) guard("Comments", () => {
    group = "Comments with no scores";
    const k = fresh(open), c = ctxFor(k), pages = k.demo.rounds.map((_, i) => { k.ui.round = i; return themesView(c); }).join("");
    check("Quotes and themes from fewer than 5 people never reach the page", [/HIDDEN QUOTE/.test(pages), /Too much on the first day|First-week schedule/.test(pages)], [false, false]);
    check("No score, color or empty score card", /status-(good|bad)|class="number"|barline/.test(pages + formHtml(k)) || /\d%/.test(words(pages + formHtml(k))), false);
    check("People are never matched between rounds", /never matches a person/.test(pages), true);
  });
  function formHtml(k) { k.ui.form = "all"; k.forms = null; const c = ctxFor(k); let out = formScreen(c); collectActs["form-go"](c, 3); out += formScreen(c); k.ui.form = null; return out; }

  // ---- 9. One dashboard, two decisions, and the plan ----
  const dash = kits.find(k => k.demo?.dashboard);
  if (dash) guard("Dashboard", () => {
    group = "Dashboard and plan";
    const k = fresh(dash), c = ctxFor(k), d = k.demo.dashboard, at = n => { resultActs.count(c, `returns:${n}`); return words(dashboardView(c)); };
    let page = words(dashboardView(c));
    const H = {
      "Brief A": b => { check(b, [d.areas.filter(a => a.score < 50).map(a => a.score), /don't act yet/.test(page), /can't stand in for it/.test(page), /Review a sample of returns/.test(page)], [[43], true, true, false]); check("With 6 answers: still no; with 12: a review of returns", [/Not enough answers yet/.test(at(6)), /Review a sample of returns/.test(at(12))], [true, true]); at("null"); },
      "Brief B": b => { check(b, [/25 points apart/.test(page), /Facilitated review/.test(page), /can't show which area caused it/.test(page)], [true, true, true]); resultActs.check(c, "scoring"); check("One check not done: no discussion yet", /Check the groups first/.test(words(dashboardView(c))), true); resultActs.check(c, "scoring"); },
      "Both briefs run side by side": b => check(b, /Both questions, side by side/.test(page), true),
      'The "+8%" change card': b => check(b, [changeCard(d.change).available, /Change unavailable/.test(page), changeCard({ baseline: 1, from: 1, to: 1, unit: 1 }).available], [false, true, true]),
      "Follow-up.": b => { const x = sampleChange(d.followUp.before, d.followUp.after); check(b, [x.from, x.to, x.points, x.small], [60, 80, 20, true]); },
      "Knowledge example": b => check(b, [d.knowledge.share, Math.round(1500 / 22), /15 of 22/.test(page), /section 4.2/.test(page), /Hypothesis/.test(page)], [68, 68, true, true, true]),
      "Action plan": b => {
        const text = () => words(planView(c)), has = x => text().includes(x);
        text(); planActs["plan-edit"](c, "t4:reject"); check(b, [has("Check a new sample of returns"), has("From your imported file"), has("From the ready-made list"), has("Written by you")], [true, true, true, true]);
        planActs["plan-ai"](c); planActs["plan-library"](c, 0); k.ui.plan.ownText = "My own"; planActs["plan-add-own"](c); planActs["plan-import"](c, "yes");
        check("With AI off, all three other sources still work", [has("Name one owner"), has("My own"), has("Photograph each returned part"), has("AI suggests")], [true, true, true, false]);
        planActs["plan-ai"](c); planActs["plan-draft"](c, "yes"); check("Four sources in one plan", [...new Set(k.ui.plan.tasks.map(x => x.source))].sort(), ["agent", "import", "library", "own"]);
        planActs["plan-edit"](c, "t4:undo"); planActs["plan-edit"](c, "t4:accept"); planActs["plan-edit"](c, "t4:undo"); check("Accept, then undo, gives back the first wording", k.ui.plan.tasks.find(x => x.id === "t4").text, "Check a new sample of returns");
      },
    };
    for (const b of bullets(dash.docs.expected.split("\n## ")[0])) guard(b, () => { const key = Object.keys(H).find(x => b.startsWith(x)); if (key) H[key](b); else check(b, "no test covers this line", "covered"); });
  });

  // ---- 10. Screens that must agree, and forms that must stay private ----
  group = "Screens and forms";
  guard("Screens", () => {
    const k = fresh(kit), c = ctxFor(k), lead = () => k.collections.filter(x => x.details).map(x => compare(k.template, x)).map(x => x.lead?.id).filter(Boolean);
    const pages = () => [...queueView(c).matchAll(/data-act="person" data-arg="(I\d+)".*?<span>([\d.]+) /g)].map(([, id, item]) => { k.ui.person = id; k.ui.item = null; return [item, compareView(c).split('id="detail"')[1].match(/<h2>([\d.]+)/)[1]]; });
    let both = pages(); check("The list and each person's page lead with the same item", [both.length, both.filter(([a, b]) => a !== b)], [9, []]);
    const listed = [...queueView(c).matchAll(/data-act="person" data-arg="(I\d+)"/g)].map(m => m[1]), leads = listed.map(id => compare(k.template, k.collections.find(x => x.id === id)).lead);
    check("The list runs from most to least urgent", [listed, leads.every((x, i) => !i || leads[i - 1].tier < x.tier || (leads[i - 1].tier === x.tier && leads[i - 1].gap >= x.gap))], [["I5", "I9", "I2", "I8", "I6", "I7", "I4", "I3", "I1"], true]);
    setupView(c); const before = lead(); compareActs.level(c, 2); compareActs.level(c, 1); compareActs["order-save"](c); both = pages();
    check("After the owner changes the order, they still agree", [both.filter(([a, b]) => a !== b), String(lead()) !== String(before)], [[], true]);
    compareActs["order-reset"](c); check("Going back restores the first order", lead(), before);
    check("Coverage shows both numbers", [/9 of 12/.test(words(queueView(c))), /\d+ of 216 questions paired/.test(words(queueView(c)))], [true, true]);
    check("Small groups are hidden in the totals", (() => { k.ui.by = "course"; return /hidden, because the group is too small/.test(words(totalsView(c))); })(), true);

    // Fill in both forms the way a person would.
    const as = role => { c.state.role = role; }, [first, second] = formsOf(k);
    k.ui.person = "live"; collectHome(c); as(second.role); check("The second form waits for the first", collectHome(c).includes(`data-act="form-open" data-arg="${second.key}"`), false);
    collectActs["form-open"](c, first.key); collectInputs["form-scope"](c, "", "shop"); collectActs["form-demo"](c); collectActs["form-send"](c);
    check("Sent, and hidden from the other side", [k.live.submissions.length, canOpen(k.template, k.live, { role: second.role, as: "form" }, first.key)], [1, false]);
    collectActs["form-open"](c, second.key); const start = words(formScreen(c)); check("The second person sees the same scope, and what was left out", [/Shop only/.test(start), /4 questions are left out/.test(start), /14 questions\./.test(start)], [true, true, true]);
    collectActs["form-go"](c, 0); collectInputs["form-answer"](c, "1.1", "1"); collectActs["form-go"](c, 99); collectActs["form-send"](c); check("A rating that needs a note can't be sent without one", k.live.submissions.length, 1);
    collectInputs["form-note"](c, "1.1", "Late start"); collectInputs["form-request-type"](c, "1.1", "equipment"); collectInputs["form-request"](c, "1.1", "Two stations are down"); collectActs["form-send"](c);
    const live = compare(k.template, k.live), one = live.rows.find(x => x.id === "1.1"); check("Both in: compared, with the note and the request for help", [live.status, live.rows.length, one.gap, k.live.submissions[1].evidence["1.1"], one.supportRequests[0].type], ["compared", 14, -3, "Late start", "equipment"]);
    as(second.role); k.ui.person = null; check("Not released: the second person sees nothing", /Nothing is released to you yet/.test(compareView(c)), true);
    compareActs.release(c, "live"); check("Only the releasing role can release", k.live.released, false); as(first.role); compareActs.release(c, "live"); as(second.role); check("After release, both sides are visible", [k.live.released, /id="detail"/.test(compareView(c))], [true, true]);
    if (scored) { const v = fresh(scored), cv = ctxFor(v); collectActs["form-open"](cv, "te"); collectActs["form-go"](cv, 0); collectInputs["form-note"](cv, "A1", "MY PRIVATE NOTE"); collectActs["form-demo"](cv); collectActs["form-send"](cv); check("Private notes stay on the device", [v.sentIn.length, JSON.stringify(v.sentIn).includes("PRIVATE")], [1, false]); }
  });

  // ---- 11. One project, three ways ----
  group = "One project, three ways";
  for (const src of kits) guard(src.template.identity.name, () => {
    const k = fresh(src), c = ctxFor(k), was = JSON.stringify(k.template); waysView(c);
    buildActs["way-min"](c, 6); buildActs["way-ask"](c, "note"); buildActs["way-helper"](c, "yes"); buildActs["way-file"](c, "good"); buildActs.addon(c, "yes"); const t3 = k.template;
    check(`${src.template.identity.name}: all changes are kept, and the file is still sound`, [t3.privacy.minGroup, t3.content.at(-1).text, t3.identity.disclaimer, t3.modules.at(-1).id, validateTemplate(t3)], [6, "Hello.", "Discuss.", "chart", []]);
    buildActs["way-file"](c, "bad"); check(`${src.template.identity.name}: a bad edit is refused and changes nothing`, [k.template === t3, k.ui.ways.problems.length > 1], [true, true]);
    buildActs.addon(c, "remove"); check(`${src.template.identity.name}: removing the add-on undoes it`, (k.template.modules || []).some(m => m.id === "chart"), false);
    check(`${src.template.identity.name}: the sample itself is sound`, validateTemplate(JSON.parse(was)), []);
  });
  guard("Plain words", () => {
    const k = fresh(open || kits[0]), c = ctxFor(k), at = n => { buildActs["way-min"](c, n); return words(waysView(c)).match(/Team [A-D] , \d+ (?:person|people) answered: . (?:Hidden|Results shown)/g).map(x => /shown/.test(x)); };
    waysView(c); check("The example teams follow the real rule: at 2, 3, 5 and 7 people", [at(2), at(3), at(5), at(7)], [[true, true, true, true], [true, true, false, false], [true, true, false, false], [true, false, false, false]]);
    buildActs["way-ask"](c, "no"); check("A request the helper must refuse offers no yes", /data-act="way-helper"/.test(waysView(c)), false);
    buildActs["way-ask"](c, "safe"); const before = k.template.privacy.minGroup; check("The helper only suggests. Nothing changes before a yes", k.template.privacy.minGroup, before); buildActs["way-helper"](c, "yes"); check("After a yes, the change is made and recorded", [k.template.privacy.minGroup, k.changes.at(-1).way], [before + 1, "helper"]);
  });
  guard("Saved files", () => {
    const k = { template: toTemplate({ ...blankAnswers(), topic: "A", who: "anon", how: "scale", questions: ["One?"] }, "my-a"), ui: {}, demo: {} }, c = ctxFor(k);
    buildActs["way-min"](c, 4); waysView(c); buildActs["way-ask"](c, "note"); buildActs["way-helper"](c, "yes"); buildActs["way-file"](c, "good"); buildActs.addon(c, "yes"); applyChange(k, { way: "wizard", setting: "ratings", value: [{ value: "1", label: "Never" }, { value: "2", label: "Always" }], label: "" });
    const back = readFile(JSON.stringify(k.template)), again = { template: toTemplate(back.answers, "my-a") }; for (const x of back.changes) applyChange(again, x);
    const sorted = o => JSON.stringify(o, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
    check("A saved project with every setting changed loads back the same", sorted(again.template) === sorted(k.template), true);
    check("A saved file with an unsafe group size is refused", Boolean(readFile(JSON.stringify({ ...k.template, privacy: { ...k.template.privacy, minGroup: 1 } })).problem), true);
    k.sentIn = [{ answers: { Q1: "1" } }]; check("A new project hides results until enough people answer", /1 of 4 needed/.test(words(ownView(c))), true);
  });

  // ---- 12. What an AI could get ----
  group = "What an AI could get";
  guard("AI", () => {
    const all = { comments: true, names: true }, sent = (k, o = all) => JSON.stringify(whatIsSent(k, o));
    for (const src of kits) check(`${src.template.identity.name}: with every switch on, nothing hidden or unreleased gets out`, (() => {
      const k = fresh(src); k.forms = { x: { notes: { A1: "PRIVATE DEVICE NOTE" } } };
      const notes = k.collections.flatMap(c => c.submissions.flatMap(q => Object.values(q.evidence || {})));
      return [/HIDDEN QUOTE|PRIVATE DEVICE/.test(sent(k)), notes.some(n => sent(k).includes(JSON.stringify(n).slice(1, -1)))];
    })(), [false, false]);
    const k = fresh(kit), c = k.collections.find(x => x.id === "I1"), note = "Picked up the meter";
    c.released = true;
    check("One person's released result needs the names switch", [sent(k, {}).includes("Coaches"), sent(k, { comments: true }).includes(note), sent(k, { names: true }).includes(c.name), sent(k).includes(note)], [false, false, true, true]);
    check("Levels with too few people are left out", whatIsSent(k).filter(([a]) => a.startsWith("Starts with")).map(([, v]) => v), ["7 people"]);
    if (scored) check("A group of one is left out, a group of three is in", [/Advisor"|Group: Advisor/.test(sent(scored)), /Group: Technician/.test(sent(scored))], [false, true]);
    if (open) check("Comments go only when switched on", [sent(open, {}).includes("ask anything"), sent(open).includes("ask anything")], [false, true]);
    const c2 = ctxFor(k); aiView(c2); aiActs["ai-choice"](c2, "none"); check("No AI: the page says nothing leaves PACT, and offers nothing to send", [/Nothing leaves PACT/.test(words(aiView(c2))), /ai-ask|ai-connect/.test(aiView(c2))], [true, false]);
    const before = JSON.stringify(compare(k.template, c)); aiActs["ai-choice"](c2, "account"); aiActs["ai-connect"](c2); aiActs["ai-ask"](c2); aiActs["ai-decide"](c2, "keep");
    check("Using AI changes no result, and is written down", [JSON.stringify(compare(k.template, c)) === before, k.ui.ai.log.length, k.ui.ai.log[0].includes("Coaches")], [true, 1, false]);
    check("No screen has a place to type a key or password", /<input|<textarea|type="password"/.test(aiView(c2)), false);
  });

  // ---- 13. Setup, updates and the owner test ----
  group = "Setup, updates and the owner test";
  guard("Setup", () => {
    const k = fresh(kit), c = { ...ctxFor(k), setup: { host: "H", modes: ["own", "host", "cloud"].map(id => ({ id, name: id, plain: "", good: "", hard: "", who: ["", "", "", ""], pay: "", steps: Array(7).fill("s"), checks: [] })), duties: ["", "", "", ""], agreement: ["x"], updates: [{ id: "fix", version: "1", security: true, changes: "", results: "", backup: "" }] } };
    for (const id of ["own", "cloud"]) { copyView(c); setupActs["set-mode"](c, id); for (let i = 1; i <= 7; i++) setupActs["set-step"](c, i); check(`Seven steps lead to a private preview: ${id}`, /private preview is ready/.test(copyView(c)), true); }
    setupActs["set-mode"](c, "host"); for (let i = 1; i <= 7; i++) setupActs["set-step"](c, i); check("Hosted by someone else: it stops until the agreement is signed", k.ui.setup.at, 2);
    setupActs["set-agree"](c); for (let i = 3; i <= 7; i++) setupActs["set-step"](c, i); check("Then it continues to the preview", /private preview is ready/.test(copyView(c)), true);
    updatesView(c); setupActs["set-update"](c, "fix:skip"); check("Skipping a security fix still warns", /still open/.test(updatesView(c)), true);
    check("The owner test starts with the rule unchanged", ruleChanged(k), false);
    setupView(c); compareActs.level(c, 2); compareActs.level(c, 1); check("Moved but not saved doesn't count", ruleChanged(k), false); compareActs["order-save"](c); check("Saved counts", ruleChanged(k), true);
    check("The notes hold only what the person gave", notesFrom({ ...blankTest(), label: "Sam", words: "Safety first", times: [65000] }).split("\n").slice(0, 4), ["Tester: Sam", "Time to explain the finding: 1 min 5 sec", "Hints used: 0", "In their own words: Safety first"]);
  });

  // ---- 14. Always a next step ----
  group = "Always a next step";
  guard("Next step", () => {
    const pages = helpKeys;
    check("Every page says what to do", pages.filter(p => !/What to do\.<\/strong> [A-Z]/.test(helpFor(...p.split("/")))), []);
    const walk = open => { const seen = []; let at = "build/about"; while (!seen.includes(at)) { seen.push(at); at = nextStep(at, open).key; } return [seen, at]; };
    const two = pages.filter(p => !/survey|units|results|differ|reports|dashboard|themes|own/.test(p)), [seen, back] = walk(two);
    check("Following Next goes through a whole project, then around again", [seen, back], [["build/about", "collect/forms", "discover/queue", "discover/compare", "discover/coaching", "act/plan", "act/outcome"], "collect/forms"]);
    check("Next never sends someone to a page they can't open", [two, ["build/ways", "collect/forms"], ["build/ways", "collect/forms", "discover/leaders"]].flatMap(open => [...pages, "build/about", "collect/about", "discover/about", "act/about"].map(p => nextStep(p, open).key).filter(k => !open.includes(k) && k !== "ai/connect")), []);
  });

  // ---- 15. Named people: the full coaching sample ----
  group = "Named people, forms and plans";
  if (kit.demo?.people) guard("People", () => {
    const k = fresh(kit), was = JSON.parse(JSON.stringify(k)), c = ctxFor(k), at = id => k.collections.find(x => x.id === id), res = id => compare(k.template, at(id)), page = v => words(v(c));
    const all = k.collections.filter(x => x.details).map(x => ({ c: x, r: compare(k.template, x) })), n = numbers(k.template, all, k.template.organization.perspectives);
    check("Every subject has a name, a date and two places to group by", all.every(x => x.c.name && /^2026-12-\d\d$/.test(x.c.date) && Object.keys(x.c.groups).length === 2), true);
    check("The overview numbers", [n.paired, n.total, n.pairs, n.urgent, n.critical], [9, 12, 156, 7, 11]);
    check("Every question has a prompt for each side, and every note belongs to an answer", [k.template.items.every(i => k.demo.prompts[i.id]?.observer && k.demo.prompts[i.id]?.self), all.every(x => x.c.submissions.every(s => Object.keys(s.evidence || {}).every(id => s.answers[id])))], [true, true]);
    k.ui.place = all[0].c.groups.location; const some = page(queueView); check("One place at a time", [some.includes(all[0].c.name), some.includes(at("I2").name)], [true, false]); k.ui.place = "";

    // Reopen, change and send a finished form.
    c.state.role = "manager"; k.ui.person = "I1"; at("I1").released = true;
    collectActs["form-open"](c, "observer"); check("A sent form opens for reading only", [/only for reading/.test(page(formScreen)), /<input type="radio"[^>]*disabled/.test(formScreen(c))], [true, true]);
    collectActs["form-reopen"](c, "observer"); check("Reopening makes it a draft, takes back the release and stops the comparison", [at("I1").submissions.find(x => x.perspective === "observer").state, at("I1").released, res("I1").status], ["draft", false, "waiting"]);
    collectInputs["form-answer"](c, "3.3", "4"); collectActs["form-go"](c, 99); collectActs["form-send"](c); check("A changed rating needs a note if it had none; this one had one, so it sends", [res("I1").status, res("I1").rows.find(x => x.id === "3.3").gap], ["compared", 0]);
    k.ui.form = null; k.ui.person = "I12"; check("Someone with nothing sent can be asked for the form", /Ask for this form/.test(page(collectHome)), true);
    collectActs["form-open"](c, "observer"); collectInputs["form-answer"](c, "1.1", "3"); check("A new draft shows at once in the overview, but is never compared", [at("I12").submissions.find(x => x.perspective === "observer").state, res("I12").coverage.paired], ["draft", 0]); k.ui.form = null;

    // The plan.
    k.ui.person = "I5"; coachingView(c); const plan = at("I5").plan; check("The plan starts from the form", [plan.step, plan.proof].map(x => x.length > 10), [true, true]);
    compareActs["plan-state"](c, "Proven"); check("\"Proven\" needs what a new visit showed", [plan.status, Boolean(plan.miss)], ["Planned", true]);
    compareInputs["plan-field"](c, "result", "Every station was checked"); compareActs["plan-state"](c, "Proven"); compareInputs["plan-field"](c, "due", ""); compareActs["plan-save"](c); check("A plan with an empty box isn't saved", plan.saved, false);
    compareInputs["plan-field"](c, "due", "2027-01-14"); compareActs["plan-save"](c); check("Saved, and it shows in the overview", [plan.saved, /Plan: Proven, look again January 14, 2027/.test(page(queueView))], [true, true]);

    // Who may see what.
    for (const role of ["senior-manager", "director"]) { c.state.role = role; check(`${role}: totals without names until the owner allows it`, [mayOpen(k, role, "queue"), page(totalsView).includes(at("I5").name)], [false, false]); }
    compareActs.permission(c); check("With permission, names can be opened", [mayOpen(k, "director", "compare"), page(totalsView).includes(at("I5").name)], [true, true]); compareActs.permission(c);
    c.state.role = "instructor"; at("I2").released = true; k.ui.person = "I2"; check("The person being rated never sees someone else's page", page(compareView).includes("Nothing is released to you yet"), true);
    collectHome(c); check("...or someone else's forms", k.ui.person, "I1");

    // Practice copies.
    keeper(k, was); c.state.role = "manager"; const mine = JSON.stringify(k.collections); k.practice(); check("A tour starts from the original sample", JSON.stringify(k.collections) === JSON.stringify(was.collections), true);
    k.collections[0].plan = { step: "x" }; k.stopPractice(); check("Leaving it brings back your own work, exactly", JSON.stringify(k.collections) === mine, true);
    k.reset(); check("Resetting puts the sample back", k.changedAny(), false);
    check("The tour's steps all point at real pages and people", k.demo.tour.every(s => k.template.organization.roles.some(x => x.id === s.role) && (!s.person || at(s.person)) && (!s.item || k.template.items.some(x => x.id === s.item))), true);
  });

  group = "The review";
  check("Answers copy as plain sentences, with notes, and unanswered ones say so", answersText([{ no: 1, title: "One?" }, { no: 2, title: "Two?" }, { no: 3, title: "Three?" }], { 1: { say: "yes" }, 2: { say: "talk", note: " Why? " } }), "Decision 1, One? Yes, as you recommend.\nDecision 2, Two? Let's talk about it. Note: Why?\nDecision 3, Three? Not answered yet.");

  group = "Upload questions";
  guard("Upload", () => {
    const on = list => list.filter(f => f.on).map(f => f.text);
    const mixed = fromText("Our survey\r\n1. What went well?\r\n  2) What got in the way?\n• Who helped you?\nQ4: What would you change?\nThank you for your time today.\nwhat went well?", ["Who helped you?"]);
    check("Numbers and bullets come off, and only questions are ticked", on(mixed), ["What went well?", "What got in the way?", "What would you change?"]);
    check("Everything else is still listed, with a reason", mixed.filter(f => !f.on).map(f => f.why), ["Doesn't look like a question", "Already on your list", "Doesn't look like a question", "Already on your list"]);
    check("A list of statements is kept, and headings are not", on(fromText("Section one:\nOne named person owns this.\nPlanning\nWe check it every week.")), ["One named person owns this.", "We check it every week."]);
    check("Wording that starts with a number is not damaged", on(fromText("3 people told me no. Is that normal?\n24 hours is enough?")), ["3 people told me no. Is that normal?", "24 hours is enough?"]);
    check("Short questions count, and a very long list says it was cut", [on(fromText("Why?\nIs it safe?")), fromText(Array.from({ length: 205 }, (_, i) => `Is number ${i} fine?`).join("\n")).more], [["Why?", "Is it safe?"], 5]);
    const rows = readTable('No,Question,Answer type\n1,"Do parts, tools and time ""line up""?",Yes/No\n2,How busy is it?,1 to 5\n3,What helps?,Open text\n4,Anything else?,\n');
    check("A table is read with its commas and quotes, and its answer types", fromRows(rows).map(f => [f.text, f.kind, f.on]), [['Do parts, tools and time "line up"?', "yes", true], ["How busy is it?", "scale", true], ["What helps?", "words", true], ["Anything else?", "", true]]);
    check("With no heading row, the longest column is used", on(fromRows(readTable("A;What is the hardest part of the week?\nB;Who do you ask for help?"))), ["What is the hardest part of the week?", "Who do you ask for help?"]);
    check("An unknown answer type stays undecided", ["dropdown", "", "Rating"].map(kindFrom), ["", "", "scale"]);
    const a = { ...blankAnswers(), topic: "T", how: "mix", questions: ["One?", "", "Two?", "Three?", "Four?"], kinds: ["scale", "words", "yes", "words", ""] }, t9 = toTemplate(a, "my-t"), back = readFile(JSON.stringify(t9));
    check("A mix keeps each question's own answer type, and loads back the same", [t9.items.map(q => q.type || "undecided"), back.answers?.kinds], [["rating", "choice", "text", "undecided"], ["scale", "yes", "words", ""]]);
    check("The review says what is still undecided", [beforePublishing(a).includes("Choose how each question is answered"), beforePublishing({ ...a, questions: ["One?"], kinds: ["yes"] }).includes("Choose how each question is answered")], [true, false]);
  });
  return results;
}

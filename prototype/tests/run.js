// The self-test. The expected answers are read from the example's own documents
// (expected-results.md and regression/priority-cases.md), not typed in again here.
// A line in those documents that no test covers counts as a FAILURE, so nothing is skipped quietly.
// This file may name example items. The application code in prototype/src may not.
import { compare, priority, suppress, filterIsSafe, orderOf, defaultOrder, programCoverage, canOpen, judge, canClaimChange, decideSuggestion } from "../src/logic.js";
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
    check("Empty stays empty: no roles, scales, rules, questions or plan", empty, { schema: "pact-template/0.2-draft", id: "my-project", version: "0.1.0", status: "draft", identity: { name: "Untitled project" }, items: [] });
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
  return results;
}

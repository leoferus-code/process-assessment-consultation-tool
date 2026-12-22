// PACT prototype: the page frame. A design tool, not the engine.
// Every word about a subject on screen comes from the template that is loaded.
// This file never checks which template is running. If a screen differs, a setting in the template says so.
import { orderOf, describe, compare, programCoverage, groupMinimum, levelRule } from "./logic.js";
import { blankAnswers, toTemplate, projectId, uniqueId, readFile } from "./start.js";
import { esc, list, count, card, quiet, upper, copyOf } from "./ui.js";
import { collectHome, formScreen, collectActs, collectInputs } from "./collect.js";
import { queueView, compareView, coachingView, historyView, totalsView, setupView, mayOpen, startFor, firstInList, compareActs, compareInputs } from "./compare.js";
import { resultsView, reviewView, themesView, ownView, dashboardView, resultActs, resultInputs } from "./results.js";
import { unitInputs, openUnit } from "./units.js";
import { unitsView, differView, reportsView, teamReports, teamActs } from "./teams.js";
import { surveyView, waysView, addonView, applyChange, buildActs, buildInputs } from "./build-screens.js";
import { planView, outcomeView, hasPlan, hasOutcome, planActs, planInputs } from "./plan.js";
import { keeper, hiddenSamples, setHidden } from "./keep.js";
import { helpFor, nextCard } from "./help.js";
import { copyView, updatesView, moveView, setupActs } from "./setup.js";
import { aiView, aiActs } from "./ai.js";
import { reviewPage, reviewLine, reviewActs, reviewInputs } from "./review.js";
import { blankTest, testPage, testBar, testActs, testInputs } from "./owner-test.js";
import { readQuestions, fromText } from "./upload.js";
import { START_STEPS, questionScreen, reviewScreen, soFar } from "./start-screens.js";
import { runTests } from "../tests/run.js";

const readSamples = () => JSON.parse(document.getElementById("kits").textContent);
const kits = readSamples();
const samples = [...kits];
// Samples with named people remember what someone changes, in this browser only.
for (const k of kits) if (k.demo?.people || k.demo?.tour) keeper(k, readSamples().find(x => x.id === k.id), Boolean(k.demo.people));
let hidden = hiddenSamples();
const isHidden = k => hidden.has(k.id);
const shown = () => kits.filter(k => !isHidden(k));
const example = JSON.parse(document.getElementById("example").textContent);
const app = document.getElementById("app");

// ---------- Small helpers ----------

const fact = card, nothing = quiet;

const PAGES = [["home", "Home"], ["build", "Build"], ["collect", "Collect"], ["discover", "Discover"], ["act", "Act"], ["setup", "Setup"], ["ai", "AI"], ["self-test", "Self-test"]];
const STEPS = {
  build: { n: 1, line: "Set up the project. You can start from a survey you already use." },
  collect: { n: 2, line: "Each person answers alone, on their phone." },
  discover: { n: 3, line: "See where people agree, where they don't, and what to talk about first." },
  act: { n: 4, line: "Agree on a next step, then go back and check whether it helped." },
  setup: { line: "Get your own copy, keep it up to date, and move it if you need to." },
  ai: { title: "Connect your AI", line: "Optional. PACT works fully without it." },
};
// ---------- What is open now. Nothing is saved. ----------

// The sample with the most demo data runs the first-time owner test.
const fullest = [...kits].sort((a, b) => b.collections.length - a.collections.length)[0];
// The page opens on the sample whose own demo data says "opensFirst". Without one, on the fullest.
const opening = kits.find(k => k.demo?.opensFirst) || fullest;
const firstShown = () => (isHidden(opening) ? shown()[0] : opening);
const state = { kit: firstShown() || fullest, role: "owner", page: "home", step: "", view: "", printing: false, tour: -1 };
const OWNER = { id: "owner", label: "Project owner" };
const rolesOf = kit => [OWNER, ...(kit.template.organization?.roles?.map(r => (kit.demo?.cast?.[r.id] ? { ...r, label: `${kit.demo.cast[r.id]}, ${r.label.toLowerCase()}` } : r)) || (kit.template.privacy?.anonymous ? [{ id: "respondent", label: "Person answering (anonymous)" }] : []))];

// Start from scratch. "draft" holds the five answers. It becomes a project at the review page.
let draft = { answers: blankAnswers(), kit: null };
let message = "";
let upload = {}; // what an uploaded list holds, until it is added or cancelled
const typed = () => JSON.stringify(draft.answers) !== JSON.stringify(blankAnswers());

function keepProject() {
  const { answers } = draft;
  if (!draft.kit) {
    draft.kit = { id: projectId(answers, kits.map(k => k.id)), own: true, collections: [], followUps: [], docs: {}, demo: {} };
    kits.push(draft.kit);
    draft.kit.unsaved = true;
  }
  draft.kit.answers = answers;
  draft.kit.template = toTemplate(answers, draft.kit.id);
  // Settings changed in Build sit on top of the five answers, so changing an answer never loses them.
  const kit = draft.kit, changes = kit.changes || [];
  kit.changes = [];
  for (const c of changes) if (c.setting !== "ratings" || kit.template.scales?.[0]?.id === "rating") applyChange(kit, c);
  kit.touched = () => { kit.unsaved = true; };
  listProjects();
}
function changed() { if (draft.kit) { draft.kit.unsaved = true; keepProject(); } }
// Before opening another project, half-finished answers become a project of their own, so they are never lost.
function setAside() { if (!draft.kit && typed()) keepProject(); }

function readAddress() {
  const [, kitId, page, view, person, form] = location.hash.split("/");
  if (kitId === "new") {
    state.page = "new";
    state.step = START_STEPS.includes(page) ? page : page === "review" ? "review" : "about";
    if (state.step === "review") {
      keepProject();
      if (state.kit !== draft.kit) state.role = OWNER.id;
      state.kit = draft.kit;
    }
    return;
  }
  const kit = shown().find(k => k.id === decodeURIComponent(kitId || "")) || (isHidden(state.kit) ? firstShown() : state.kit);
  if (kit !== state.kit) { if (beforeTour && kit !== beforeTour.kit) endTour(false); state.role = OWNER.id; }
  state.kit = kit;
  state.page = page === "owner-test" || page === "review" || PAGES.some(([id]) => id === page) ? page : "home";
  state.view = view || "";
  // A link can open one person's form directly.
  if (state.page === "collect" && person && kit.collections.some(c => c.id === person)) { kit.ui ||= {}; Object.assign(kit.ui, { person, form: form || null }); }
}
const link = (page, kit = state.kit) => `#/${encodeURIComponent(kit.id)}/${page}`;

// ---------- Words borrowed from the template, to show that they are examples ----------

function exampleWords(t) {
  const words = [...Object.values(t.terms || {}), ...(t.organization?.roles || []).map(r => r.label)].filter(w => typeof w === "string");
  const different = words.map(w => w.toLowerCase()).filter((w, i, all) => !all.slice(0, i).some(earlier => w.startsWith(earlier))); // skips plurals
  return different.slice(0, 2);
}
function topicNote(t) {
  const words = exampleWords(t).map(w => `"${esc(w)}"`).join(" and ");
  return `<p class="note"><strong>The topics here are only examples.</strong> ${words ? `Words like ${words} come from the sample project, not from PACT.` : "This sample project's questions come from its template, not from PACT."} Yours would use your own roles, questions and words.</p>`;
}

// ---------- Screens ----------

// The project first, then each step one stair lower.
function cascade() {
  const stairs = [["build", 104, 146], ["collect", 160, 222], ["discover", 216, 298], ["act", 272, 374]];
  const from = [[52, 90], ...stairs.map(([, x, y]) => [x, y + 24])];
  return `<figure class="cascade"><svg viewBox="0 0 440 410" role="group" aria-label="A cascade: your project, then Build, Collect, Discover and Act">
    <defs><radialGradient id="glow"><stop offset="0" stop-color="#1B62B8" stop-opacity=".6"/><stop offset="1" stop-color="#020814" stop-opacity="0"/></radialGradient>
      <marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="#3E9BE6"/></marker></defs>
    <ellipse cx="200" cy="205" rx="215" ry="200" fill="url(#glow)"/>
    ${stairs.map(([, x, y], i) => { const [fx, fy] = from[i]; return `<path d="M${fx} ${fy} V${y - 16} Q${fx} ${y} ${fx + 16} ${y} H${x - 30}" fill="none" stroke="#3E9BE6" stroke-width="3" marker-end="url(#tip)"/>`; }).join("")}
    <circle cx="52" cy="50" r="38" fill="#081A3C" stroke="#D6EEFF" stroke-width="4"/><circle cx="52" cy="50" r="13" fill="#42AEFF"/>
    <text class="first-stair" x="106" y="60">Your project</text>
    ${stairs.map(([id, x, y], i) => `<a href="${link(id)}"><title>Open ${upper(id)}</title><rect class="hit" x="${x - 26}" y="${y - 28}" width="${436 - x + 26}" height="56" rx="28"/><circle cx="${x}" cy="${y}" r="22" fill="#081A3C" stroke="#9AD7FF" stroke-width="4"/><text class="stair" x="${x}" y="${y + 8}" text-anchor="middle">${i + 1}</text><text x="${x + 36}" y="${y + 9}">${upper(id)}</text></a>`).join("")}
  </svg><figcaption><strong>In words:</strong> start with your project. Then Build, Collect, Discover and Act, one after another. After Act, you can go around again.</figcaption></figure>`;
}

function projectCard(k) {
  const open = k === state.kit;
  return `<a class="card pick ${open ? "picked" : ""}" ${open ? 'aria-current="true"' : ""} href="${link("home", k)}">
    <strong class="title">${esc(k.template.identity.name)}</strong><span>${esc(k.template.identity.purpose)}</span>
    <span class="status">${open ? "✓ Open now" : "Open this project"}</span></a>`;
}

function home() {
  const t = state.kit.template;
  return `<div class="hero"><header>
      <h1 tabindex="-1">Ask the right people. Decide what to do. See if it worked.</h1>
      <p class="lead">This is the Phase 1 prototype. Every step now has working screens, on made-up data.</p>
      ${topicNote(t)}
      <p class="moves"><a class="button main" href="#/new/about" data-do="new">Start from scratch</a><a class="button" href="${link("build")}">Look around this sample</a></p>
    </header>${cascade()}</div>
    ${hidden.size ? "" : `<section class="card split"><span><strong>${example.review.approved ? "Phase 1 is approved." : "Phase 1 is ready for your review."}</strong> ${reviewLine(example.review)}</span><a class="button" href="${link("review")}">Open the review</a></section>`}
    <h2 class="big">Start a project</h2>
    <a class="card chosen first" href="#/new/about" data-do="new"><span class="title">Start from scratch</span><span>Any subject. Five short questions. It starts empty: no roles, no scores and no borrowed words.</span><span class="button main">${typed() && !draft.kit ? "Continue" : "Start"}</span></a>
    <p class="moves"><button type="button" class="button" data-do="load">Load a saved project</button><input type="file" id="file" accept=".json,application/json" hidden aria-label="Load a saved project"></p>
    <p id="message" role="status" ${message ? "" : "hidden"}>${esc(message)}</p>
    ${shown().some(k => k.own) ? `<h2 class="big">Your projects</h2><div class="grid">${kits.filter(k => k.own).map(projectCard).join("")}</div>` : ""}
    ${samples.some(k => !isHidden(k)) ? `<h2 class="big">Or open a sample</h2>
    <p class="lead">Each project is its own separate copy, with its own data. Switching between them here is only for this demo.</p>
    <div class="grid">${samples.filter(k => !isHidden(k)).map(projectCard).join("")}</div>` : ""}
    <h2 class="big">The four steps</h2>
    <div class="grid">${Object.entries(STEPS).filter(([, s]) => s.n).map(([id, s]) => `<a class="card" href="${link(id)}"><span class="title">${s.n}. ${upper(id)}</span><span class="quiet">${s.line}</span></a>`).join("")}</div>
    <div class="grid wide">
      ${fact("Always true", list(["Every screen uses the same order for what to talk about first.", "Nobody sees the other person's answers until they are released.", "Small groups stay hidden, so nobody can be picked out.", "Everything works with AI turned off."]))}
      ${fact("What is pretend here", list(["Signing in, sending and publishing don't really happen. A sample with named people remembers your changes, in this browser only.", "Changing who you view as is simulated. It is not real access control.", "Every person, number and note in the samples is made up."]))}
      ${isHidden(fullest) ? "" : fact("Testing PACT with someone new?", `<p>Two small tasks for a person who has never seen it. The page keeps the time.</p><p><a class="button" href="${link("owner-test", fullest)}">Open the first-time owner test</a></p>`)}
    </div>`;
}

const KIND = { band: "Score levels", cap: "Limit on the best level", select: "Which answer counts", sort: "Order of the list", tier: "What leads", flag: "Things to flag", gap: "Differences", require: "What an answer needs", suppress: "Hidden groups" };

const facts = {
  build(t, kit) {
    const items = t.items || [], rules = [...(t.rules || []), ...(t.briefs || []).flatMap(b => b.rules || [])];
    return fact("Questions", items.length
      ? `<p class="number">${items.length}</p>${t.sections ? list(t.sections.map(s => `${esc(s.name)}: ${items.filter(i => i.section === s.id).length}`)) : list(items.map(i => esc(i.text)))}`
      : nothing(`None yet. They get written in the setup interview.`) + (t.sections ? `<p>Sections ready for them:</p>${list(t.sections.map(s => esc(s.name)))}` : ""))
      + fact("Rules, in plain words", rules.length ? `<p class="number">${rules.length}</p>${list(rules.map(r => `<strong>${KIND[r.kind] || esc(r.kind)}.</strong> ${esc(r.explain)}`), "spaced")}` : nothing(kit.own ? "No rules yet." : "This project has no rules, on purpose. It doesn't score anyone."));
  },
  collect(t) {
    const items = t.items || [], perspectives = t.organization?.perspectives || [], roles = t.organization?.roles || [];
    const out = [];
    if (perspectives.length) out.push(fact("Who answers", list(perspectives.map(p => `${esc(p.label)}${roles.some(r => r.id === p.role && r.label !== p.label) ? `, filled in by: ${esc(roles.find(r => r.id === p.role).label)}` : ""}`)) + (t.collection?.blindUntilRelease ? "<p>Each side stays hidden from the other until release.</p>" : "")));
    else if (roles.length) out.push(fact("Who answers", list(roles.map(r => `${esc(r.label)}: ${r.givesName === undefined ? "name or no name, not decided yet" : r.givesName ? "gives a name" : "role only, no name"}`))));
    else if (t.privacy?.anonymous) out.push(fact("Who answers", "<p>Anyone invited, with no name and no role. Answers are never matched from one round to the next.</p>"));
    if (t.stages && items.length) out.push(fact("Questions at each stage", list(t.stages.map(s => `${esc(s.label)}: <strong>${items.filter(i => !(i.hiddenAt || []).includes(s.id)).length}</strong>`))));
    if (t.collection?.scopes && items.length) out.push(fact("Questions for each scope", list(t.collection.scopes.map(s => `${esc(s.label)}: <strong>${items.filter(i => !i.scopes || i.scopes.includes(s.id)).length}</strong>`))));
    out.push(fact("Answer choices", !t.scales ? nothing("Not chosen yet.") : !t.scales.length ? "<p>None. People answer in their own words.</p>" : t.scales.map(s => (s.options.length ? list(s.options.map(o => esc(o.label))) : nothing("A rating scale. Its ratings aren't written yet."))).join("")));
    return out.join("");
  },
  discover(t, kit) {
    const out = [];
    if (kit.own) out.push(fact("Results", nothing("No answers yet. Results appear here once people answer.")));
    if (t.comparison) {
      const c = programCoverage(kit.collections.filter(x => x.details).map(x => compare(t, x)));
      if (c.total) out.push(fact("Ready to compare", `<p class="number">${c.paired} of ${c.total}</p><p>${esc(t.terms?.subjects || "subjects")} have answers from both sides.</p>`));
      out.push(fact("What leads, in this order", `<ol>${orderOf(t).tiers.map(x => `<li>${esc(upper(describe(x.when)))}</li>`).join("")}</ol><p class="quiet">Every screen uses this one order.</p>`));
    }
    for (const b of t.briefs || []) if (b.label) out.push(fact(esc(b.label), `${(b.rules || []).map(r => `<p>${esc(r.explain)}</p>`).join("")}<p><strong>Next step:</strong> ${esc(b.nextStep)}</p>`));
    const bands = (t.rules || []).find(r => r.kind === "band");
    out.push(fact("Scores", bands ? `<p>${esc(bands.explain)}</p>` : (t.measures || []).length ? nothing("Weights are not set yet, so nothing is scored.") : kit.own && (!t.scales || t.scales.length) ? nothing("No score levels are set.") : "<p>This project has no scores and no colors." + ((t.briefs || []).some(b => b.outputs?.some(o => o.type === "themes")) ? " It reports themes in people's own words.</p>" : "</p>")));
    out.push(fact("Group privacy", `<p class="number">${groupMinimum(t)}</p><p>${t.privacy?.minGroup ? "people at least, before a group is shown." : "people at least, before a group is shown. The template doesn't set a number, so PACT's own minimum applies."}</p>`));
    return out.join("");
  },
  act(t) {
    const a = t.actions, out = [];
    if (a?.owners && !a.owners.length) out.push(fact("Action plan", nothing("Turned on. Nobody is chosen to own a step yet.")));
    if (a?.owners?.length) out.push(fact("Who can own a step", list(a.owners.map(esc))));
    if (a?.example) {
      out.push(fact("Where steps come from", list(a.example.sources.map(s => `${{ import: "Imported", library: "Ready-made", own: "Your own", agent: "AI draft" }[s.type] || esc(s.type)}: ${esc(s.what)}`))));
      out.push(fact("When to check", list(a.example.milestones.map(m => `After ${m.after.amount} ${esc(m.after.unit)}: ${esc(m.task)}`), "spaced")));
    }
    const fixes = (t.items || []).filter(i => i.fix);
    if (fixes.length) out.push(fact("Ready-made fixes", `<p class="number">${fixes.length}</p><p>For example: ${esc(fixes[0].fix)}</p>`));
    return out.join("") || fact("Next steps", nothing(t.status === "draft" && !(t.briefs || t.actions) ? "Not decided yet." : "This project doesn't use an action plan."));
  },
};

// ---------- The screens inside each step. What a project offers comes from what its template and data hold. ----------

const VIEWS = {
  build: [["survey", "Start from a survey", k => k.demo.survey, surveyView], ["ways", "Change this project", () => true, waysView], ["addon", "Add-ons", () => true, addonView]],
  collect: [["forms", "Forms", () => true, collectHome]],
  discover: [["units", k => `All ${k.template.terms?.units || "places"}`, k => k.demo.units, unitsView], ["results", "Results", k => levelRule(k.template), resultsView], ["differ", "Where teams differ", k => teamReports(k.template).length, differView], ["reports", "Team reports", k => teamReports(k.template).length, reportsView], ["dashboard", "Dashboard", k => k.demo.dashboard, dashboardView], ["themes", "Themes", k => k.demo.rounds, themesView], ["own", "Answers", k => k.own, ownView],
    ["queue", "Overview", k => k.template.comparison, queueView], ["compare", "Side by side", k => k.template.comparison, compareView], ["coaching", "Coaching plan", k => k.template.comparison, coachingView],
    ["history", "History", k => k.demo.history, historyView], ["leaders", "Totals", k => k.template.comparison, totalsView], ["setup", "What comes first", k => k.template.comparison, setupView], ["review", "Five review tests", k => k.demo.privacyDemo, reviewView]],
  setup: [["copy", "Set up a copy", () => true, copyView], ["updates", "Updates", () => true, updatesView], ["move", "Move or restore", () => true, moveView]],
  ai: [["connect", "Your choices", () => true, aiView]],
  act: [["plan", "Action plan", hasPlan, planView], ["outcome", "Did it help?", hasOutcome, outcomeView]],
};
const ctx = {
  state, get samples() { return samples.filter(k => !isHidden(k)); }, common: example.common, setup: example.setup, review: example.review, test: blankTest(),
  draw: () => draw(),
  leave(url) { const a = document.createElement("a"); a.href = url; a.click(); },
  tour: () => state.tour >= 0,
  firstName: () => ctx.test.who,
  // The test always runs on a fresh copy of the sample with the most demo data.
  startTest() {
    const kit = fullest;
    endTour(false); kit.practice(); kit.changes = [];
    state.role = OWNER.id;
    Object.assign(ctx.test, blankTest(), { label: ctx.test.label, on: true, began: Date.now(), who: firstInList(kit) });
    location.hash = link("home", kit);
  },
  endTest() { fullest.stopPractice(); Object.assign(ctx.test, { on: false, done: true }); go(`${link("owner-test")}`); },
  resetTest() { ctx.test = blankTest(); },
  get kit() { return state.kit; },
  link: (page, view) => `${link(page)}/${view}`,
  open(page, view) { location.hash = ctx.link(page, view); },
};
const aboutView = id => { const t = state.kit.template; return `<div class="grid wide">${facts[id](t, state.kit)}${(t.content || []).filter(c => c.type === "verbatim").map(c => fact("The client's exact words", `<blockquote>${c.text.trim() ? esc(c.text) : "Empty"}</blockquote>`)).join("")}</div>`; };

function step(id) {
  const { kit } = state, t = kit.template, role = rolesOf(kit).find(r => r.id === state.role);
  if (id === "collect" && kit.ui.form) return formScreen(ctx);
  const views = [...VIEWS[id].filter(v => v[2](kit)), ...(facts[id] ? [["about", "Summary", null, () => aboutView(id)]] : [])];
  const wanted = state.view || (id === "discover" && startFor(kit, state.role)) || views[0][0];
  const view = views.find(v => v[0] === wanted) || views[0];
  const allowed = id !== "discover" || view[0] === "about" || mayOpen(kit, state.role, view[0]);
  const access = (t.privacy?.access || []).find(a => a.role === role.id), reading = view[0] === "about";
  // Every page this project has, and this role may open.
  const open = Object.entries(VIEWS).flatMap(([page, list]) => list.filter(v => v[2](kit) && (page !== "discover" || mayOpen(kit, state.role, v[0]))).map(v => `${page}/${v[0]}`));
  const next = allowed ? nextCard(`${id}/${view[0]}`, open, ctx.link, reading) : "";
  return `<header><p class="quiet">${esc(t.identity.name)}</p><h1 tabindex="-1">${STEPS[id].n ? `${STEPS[id].n}. ` : ""}${STEPS[id].title || upper(id)}</h1><p class="lead">${STEPS[id].line}</p>${kit.own && facts[id] ? `<p><button type="button" class="button" data-do="edit">Change my five answers</button></p>` : ""}</header>
    ${views.length < 2 ? "" : `<div class="tabs" role="navigation" aria-label="${upper(id)} screens">${views.map(v => `<a href="${ctx.link(id, v[0])}" ${v === view ? 'aria-current="page"' : ""}>${typeof v[1] === "function" ? esc(v[1](kit)) : v[1]}</a>`).join("")}</div>`}
    ${role.id === OWNER.id || !facts[id] ? "" : `<p class="note"><strong>Viewing as: ${esc(role.label)} (simulated).</strong> ${access ? `This role sees: ${esc(access.sees)}` : "The template doesn't say yet what this role can see."}</p>`}
    ${allowed ? helpFor(id, view[0]) : ""}
    ${reading ? next : ""}
    ${allowed ? view[3](ctx) : card("This role can't open this page", `<p>${esc(role.label)} doesn't have permission. ${esc(kit.demo.views.status)}</p><p><button type="button" class="button main" data-act="as-owner">View as the project owner</button></p>`, "chosen")}
    ${reading ? "" : next}
    ${t.identity.disclaimer && facts[id] ? `<p class="note">${esc(t.identity.disclaimer)}</p>` : ""}`;
}

let tests; // run once, in this browser
function selfTest() {
  tests ||= samples.some(k => k.docs.priority) ? runTests(readSamples()) : [];
  if (!tests.length) return `<h1 tabindex="-1">Self-test</h1><p class="lead">The test cases aren't in this build.</p>`;
  const ran = tests.filter(r => !r.skip), skipped = tests.filter(r => r.skip), failed = ran.filter(r => !r.pass), groups = [...new Set(ran.map(r => r.group))];
  const mark = ok => `<strong class="${ok ? "pass" : "fail"}">${ok ? "✓ Pass" : "✕ Fail"}</strong>`;
  return `<h1 tabindex="-1">Self-test</h1>
    <section class="card chosen"><p class="number">${failed.length ? `✕ ${failed.length} of ${ran.length} checks fail` : `✓ All ${ran.length} checks pass`}</p>
    <p>These ran just now, in this browser. The expected answers are read from the example's own documents. A line in the listed sections that no check covers counts as a fail.</p></section>
    ${hidden.size ? "" : groups.map(g => { const rows = ran.filter(r => r.group === g), bad = rows.filter(r => !r.pass).length;
      return `<details class="card" ${bad ? "open" : ""}><summary><span class="title">${esc(g)}</span> ${mark(!bad)} <span class="quiet">${rows.length - bad} of ${rows.length}</span></summary>
        <ul class="results">${rows.map(r => `<li>${mark(r.pass)} ${esc(r.name)}${r.pass ? "" : `<br>Expected ${esc(r.want)}. Got ${esc(r.got)}.`}</li>`).join("")}</ul></details>`; }).join("")}
    ${skipped.length && !hidden.size ? card("Written down, but not tested here", list(skipped.map(r => `${esc(r.name)} <span class="quiet">${esc(r.skip)}</span>`))) : ""}`;
}

// ---------- The guided tour: a sample's own story, on a practice copy ----------

let beforeTour = null;
function tourTo(n) {
  const kit = beforeTour?.kit || state.kit, steps = kit.demo.tour;
  if (n < 0 || n >= steps.length) return endTour(true);
  if (!beforeTour) { beforeTour = { kit, role: state.role, hash: location.hash || link("home", kit) }; kit.practice(); }
  const s = steps[n];
  state.tour = n; state.role = s.role;
  if (s.unit) openUnit(kit, s.unit);
  Object.assign(kit.ui, { person: s.person || kit.ui.person, item: s.item || null, form: null, more: false });
  if (s.form) { ACTS["form-open"](ctx, s.form); kit.forms[`${s.person || "live"}/${s.form}`].at = kit.template.items.findIndex(i => i.id === s.item); state.role = s.role; }
  go(`${link(s.page, kit)}/${s.view}`);
}
function endTour(back) {
  if (!beforeTour) return;
  const { kit, role, hash } = beforeTour;
  beforeTour = null; state.tour = -1; state.role = role; kit.stopPractice();
  if (back) go(hash);
}
function tourBar() {
  const steps = (beforeTour?.kit || state.kit).demo.tour, s = steps[state.tour], b = (label, n, main) => `<button type="button" class="button ${main ? "main" : ""}" data-act="tour-go" data-arg="${n}">${label}</button>`;
  return `<div class="inside"><p><strong>Guided tour, ${state.tour + 1} of ${steps.length}: ${esc(s.title)}.</strong> ${esc(s.text)}</p><div class="moves">${state.tour ? b("Previous step", state.tour - 1) : ""}${b(state.tour < steps.length - 1 ? "Next step of the tour" : "Finish the tour", state.tour + 1, true)}${b("Leave the tour", -1)}</div></div>`;
}

// ---------- Hidden panel: choose which samples show. Tap the demo label five times, or press Ctrl + Shift + H. ----------

function toggleSample(id) {
  const next = new Set(hidden);
  if (next.has(id)) next.delete(id); else next.add(id);
  if (!kits.some(k => !next.has(k.id))) return; // something has to stay open
  hidden = next; setHidden(hidden); endTour(false); listProjects();
  if (isHidden(state.kit)) { state.kit = firstShown(); state.role = OWNER.id; history.replaceState(null, "", link("home", state.kit)); readAddress(); }
  draw(); secretPanel();
}
function secretPanel() {
  const last = shown().length === 1;
  $("secret").innerHTML = `<h2 id="secret-title">Show or hide samples</h2><p>Hidden samples leave the project menu, Home and every link. This device remembers your choice.</p>
    <div class="options">${samples.map(k => { const on = !isHidden(k); return `<button type="button" class="button full ${on ? "on" : ""}" aria-pressed="${on}" data-act="sample-switch" data-arg="${esc(k.id)}" ${on && last ? "disabled" : ""}>${on ? "✓ Showing" : "– Hidden"}: ${esc(k.template.identity.name)}</button>`; }).join("")}</div>
    ${last ? "<p>One project always has to stay.</p>" : ""}<p class="quiet">This only tidies the screen. The samples are still inside the page file, so don't rely on it to keep something private.</p>
    <p><button type="button" class="button main" id="secret-close">Close</button></p>`;
  if (!$("secret").open) $("secret").showModal();
  $("secret-close").onclick = () => $("secret").close();
}

// ---------- The frame ----------

app.innerHTML = `<a class="skip" href="#main">Skip to the content</a>
  <nav aria-label="Main"><span class="logo"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3"/></svg>PACT</span><span id="menu"></span></nav>
  <div class="bar"><button type="button" class="demo" id="demo"></button>
    <label>Project <select id="project"></select></label>
    <label>View as (simulated) <select id="role"></select></label>
    <button class="button" id="print" type="button">Print view</button><button class="button main" id="paper" type="button" hidden>Print or save as PDF</button></div>
  <main id="main"></main><aside id="task" aria-label="Your task" hidden></aside><dialog id="secret" aria-labelledby="secret-title"></dialog>`;
const $ = id => document.getElementById(id);
function listProjects() {
  $("project").innerHTML = shown().map(k => `<option value="${esc(k.id)}">${k.own ? "Yours: " : ""}${esc(k.template?.identity.name)}</option>`).join("") + `<option value="+">+ New project</option>`;
}
listProjects();

function draw() {
  for (const k of kits) { k.ui ||= {}; k.demo ||= {}; }
  $("menu").innerHTML = PAGES.map(([id, label]) => `<a href="${link(id)}" ${id === state.page ? 'aria-current="page"' : ""}>${label}</a>`).join("");
  $("demo").textContent = state.page === "new" || state.kit.own ? "! Demo: use made-up data. Nothing is saved." : state.tour >= 0 ? "! Tour: practice only. Your own work is safe." : state.kit.demo.people ? (state.kit.kept === false ? "! Demo: made-up data. Changes last until you close this page." : "! Demo: made-up data. Your changes stay in this browser.") : "! Demo: made-up data";
  $("project").value = state.kit.id;
  $("role").innerHTML = rolesOf(state.kit).map(r => `<option value="${esc(r.id)}">${esc(r.label)}</option>`).join("");
  $("role").value = state.role;
  $("main").innerHTML = state.page === "home" ? home() : state.page === "new" ? (state.step === "review" ? reviewScreen(draft.answers, { build: link("build"), collect: link("collect") }) : questionScreen(state.step, draft.answers, example.hints, upload)) : state.page === "self-test" ? selfTest() : state.page === "owner-test" ? testPage(ctx) : state.page === "review" ? reviewPage(ctx) : step(state.page);
  const busy = ctx.test.on || state.tour >= 0;
  $("task").hidden = !busy;
  $("task").innerHTML = ctx.test.on ? testBar(ctx) : busy ? tourBar() : "";
  document.body.classList.toggle("testing", busy);
  document.title = state.page === "new" ? "Start from scratch | PACT prototype" : `${PAGES.find(([id]) => id === state.page)?.[1] || (state.page === "review" ? "Phase 1 review" : "First-time owner test")}: ${state.kit.template.identity.name} | PACT prototype`;
  // The questions are about a new project, so the switches for the open one step aside.
  const form = state.page === "collect" && Boolean(state.kit.ui.form);
  document.querySelectorAll(".bar label").forEach(l => (l.hidden = form || (state.page === "new" && state.step !== "review")));
  $("print").hidden = form;
  document.body.classList.toggle("printing", state.printing);
  $("print").textContent = state.printing ? "Back to the screen" : "Print view";
  $("paper").hidden = !state.printing;
  if (state.printing) document.querySelectorAll("details").forEach(d => (d.open = true));
}

addEventListener("hashchange", () => {
  if (location.hash === "#main") return $("main").querySelector("h1").focus();
  const before = state.page + state.step + state.view + state.kit.id;
  if (upload.said) upload = {};
  readAddress(); draw();
  message = "";
  if (before !== state.page + state.step + state.view + state.kit.id) { scrollTo(0, 0); $("main").querySelector("h1").focus({ preventScroll: true }); }
});
$("project").onchange = e => {
  if (e.target.value === "+") { DO.new(); return go("#/new/about"); }
  location.hash = link(state.page, kits.find(k => k.id === e.target.value)); };
$("role").onchange = e => { state.role = e.target.value; Object.assign(state.kit.ui, { form: null, askingOpen: false }); draw(); };
let taps = [];
$("demo").onclick = () => { taps = [...taps, Date.now()].filter(t => Date.now() - t < 3000); if (taps.length >= 5) { taps = []; secretPanel(); } };
addEventListener("keydown", e => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "h") { e.preventDefault(); secretPanel(); } });
$("print").onclick = () => { state.printing = !state.printing; draw(); };
$("paper").onclick = () => print();

// ---------- Start from scratch: typing, choosing, saving and loading ----------

const go = hash => { if (location.hash === hash) { readAddress(); draw(); scrollTo(0, 0); $("main").querySelector("h1").focus({ preventScroll: true }); } else location.hash = hash; };

const DO = {
  // A finished project stays as it is. "Start from scratch" then opens a new, empty one.
  new() { upload = {}; if (draft.kit) draft = { answers: blankAnswers(), kit: null }; },
  example() {
    if (typed() && !confirm("Replace what you typed with the example?")) return;
    draft.answers = copyOf(example.answers); changed(); go("#/new/review");
  },
  restart() {
    if (typed() && !confirm("Clear all five answers and start over?")) return;
    upload = {}; draft.answers = blankAnswers(); changed(); go("#/new/about");
  },
  edit() { setAside(); draft = { answers: state.kit.answers, kit: state.kit }; go("#/new/about"); },
  save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(draft.kit.template, null, 2) + "\n"], { type: "application/json" }));
    a.download = `${draft.kit.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    draft.kit.unsaved = false;
  },
  load() { $("file").click(); },
};
// Screens name an action in data-act or data-in. The screen files say what it does.
const ACTS = { ...collectActs, ...compareActs, ...resultActs, ...teamActs, ...buildActs, ...planActs, ...setupActs, ...aiActs, ...testActs, ...reviewActs, "as-owner"() { state.role = OWNER.id; },
  "tour-go"(_, n) { tourTo(Number(n)); return "top"; },
  "reset-sample"() { if (confirm("Put this sample back to how it started? Your changes to it will be gone.")) state.kit.reset(); return "top"; },
  "sample-switch"(_, id) { toggleSample(id); } };
const INPUTS = { ...collectInputs, ...compareInputs, ...unitInputs, ...resultInputs, ...buildInputs, ...planInputs, ...testInputs, ...reviewInputs };
const toTop = () => { scrollTo(0, 0); $("main").querySelector("h1").focus({ preventScroll: true }); };
app.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const { act, arg } = el.dataset, hash = location.hash, opened = [...document.querySelectorAll("#main details")].map(d => d.open), y = scrollY;
  const then = ACTS[act](ctx, arg);
  state.kit.save?.();
  if (location.hash !== hash) return; // the address changed, so the page draws itself
  draw();
  if (then === "top") return toTop();
  if ($("secret").open) return;
  const all = document.querySelectorAll("#main details");
  if (all.length === opened.length) all.forEach((d, i) => (d.open = opened[i]));
  scrollTo(0, y);
  if (then === "detail" && innerWidth < 761) $("detail").scrollIntoView();
  if (then === "ask") $("ask").scrollIntoView({ block: "center" });
  if (String(then).startsWith("decision-")) { $(then).scrollIntoView(); $(then).querySelector("button").focus({ preventScroll: true }); return; }
  const same = then && $(then) || [...document.querySelectorAll(`[data-act="${act}"]`)].find(x => x.dataset.arg === arg);
  (same || $("main").querySelector("h1")).focus({ preventScroll: true });
});
app.addEventListener("input", e => {
  const { in: name, arg } = e.target.dataset;
  if (!name) return;
  const then = INPUTS[name](ctx, arg, e.target.value);
  state.kit.save?.();
  if (then !== "draw") return;
  const { id, value } = e.target, y = scrollY;
  draw(); scrollTo(0, y);
  (id ? $(id) : [...document.querySelectorAll(`[data-in="${name}"]`)].find(x => x.value === value))?.focus({ preventScroll: true });
});
$("main").addEventListener("click", e => {
  const el = e.target.closest("[data-do],[data-pick],[data-add]");
  if (!el) return;
  const { do: act, pick, add } = el.dataset, a = draft.answers;
  if (act) return DO[act]();
  let focus;
  if (pick) {
    const [key, id] = pick.split(":");
    if (key === "after") a.after = a.after.includes(id) ? a.after.filter(x => x !== id) : [...a.after, id];
    else a[key] = id;
    focus = `[data-pick="${pick}"]`;
  } else { a[add].push(""); focus = `#${add}-${a[add].length - 1}`; }
  changed(); draw(); document.querySelector(focus).focus();
});
$("main").addEventListener("input", e => {
  if (state.page !== "new") return;
  if (e.target.id === "up-file") return;
  if (e.target.id === "pasted") { upload.text = e.target.value; return; }
  const [key, part] = e.target.id.split("-"), a = draft.answers;
  if (key === "kinds") a.kinds ||= [];
  if (part === undefined) a[key] = e.target.value;
  else a[key][key === "verbatim" ? part : Number(part)] = e.target.value;
  changed();
  $("so-far").innerHTML = soFar(a);
});
// A link that ends in #tour opens the guided tour.
if (location.hash === "#tour" && !isHidden(fullest)) { state.kit = fullest; setTimeout(() => tourTo(0)); }
$("main").addEventListener("change", async e => {
  if (e.target.id !== "file" || !e.target.files[0]) return;
  const file = readFile(await e.target.files[0].text());
  if (file.problem) { message = file.problem; draw(); return $("message").scrollIntoView({ block: "center" }); }
  setAside();
  const id = uniqueId(file.id, kits.map(k => k.id));
  draft = { answers: file.answers, kit: { id, own: true, collections: [], followUps: [], docs: {}, demo: {}, answers: file.answers, changes: file.changes } };
  kits.push(draft.kit);
  keepProject();
  go("#/new/review");
});
// ---------- Upload questions ----------

const showUpload = () => { draw(); $("upload")?.scrollIntoView({ block: "nearest" }); $("upload")?.querySelector("button").focus({ preventScroll: true }); };
const haveNow = () => draft.answers.questions.filter(q => q.trim());
const UP = {
  choose() { $("up-file").click(); },
  paste() { upload = { paste: !upload.paste, text: upload.text }; showUpload(); $("pasted")?.focus(); },
  read() { const found = fromText(upload.text || "", haveNow()); upload = found.length ? { found, name: "your pasted list" } : { paste: true, problem: "Paste at least one question first." }; showUpload(); },
  tick(i) { const f = upload.found[i]; f.on = !f.on; draw(); document.querySelector(`[data-up="tick:${i}"]`).focus(); },
  cancel() { upload = {}; showUpload(); },
  add() {
    const a = draft.answers, take = upload.found.filter(f => f.on), kept = a.questions.map((q, i) => [q, a.kinds?.[i] || ""]).filter(([q]) => q.trim());
    if (!a.how && take.some(f => f.kind)) a.how = "mix";
    const all = [...kept, ...take.map(f => [f.text, a.how === "mix" ? f.kind : ""])];
    a.questions = all.map(x => x[0]); a.kinds = all.map(x => x[1]);
    upload = { said: `${take.length} ${take.length === 1 ? "question" : "questions"} added.${state.step === "how" ? " You will see them on the next page." : ""}` };
    changed(); showUpload();
  },
};
$("main").addEventListener("click", e => { const b = e.target.closest("[data-up]"); if (b) { const [act, i] = b.dataset.up.split(":"); UP[act](Number(i)); } });
$("main").addEventListener("change", async e => {
  if (e.target.id !== "up-file" || !e.target.files[0]) return;
  const file = e.target.files[0], mine = draft;
  const got = await readQuestions(file.name, new Uint8Array(await file.arrayBuffer()), haveNow());
  if (mine !== draft) return;
  upload = got.problem ? { problem: got.problem, paste: true } : { found: got.found, name: file.name };
  if (state.page === "new") showUpload();
});

// Nothing is stored, so the browser asks before a project that was not saved is lost.
addEventListener("beforeunload", e => { if (kits.some(k => k.unsaved) || (!draft.kit && typed())) e.preventDefault(); });

readAddress(); draw();

// Discover, for scored projects, open comments and dashboards. Every group goes through suppress() first.
import { scoreOne, officialOf, levelRule, levelOf, suppress, filterIsSafe, groupMinimum, teamColumns, questionsFor, runBrief, changeCard, scaleOf } from "./logic.js";
import { esc, list, count, card, quiet, upper, btn, row, option, text, status, bar, copyOf, niceDate } from "./ui.js";
import { answersIn, unitsOf, unitNow, unitPick, levelChip, headlineFor, heldBack, measuredBars, fixList, biggestGap, numberLine, officialPair, changeText, contentOf } from "./units.js";

const pct = n => `${Math.round(n)}%`;
const roleOf = (kit, id) => kit.template.organization.roles.find(r => r.id === id);

// People who gave only a role are shown as groups, never one by one.
export function groupReport(kit, responses) {
  const t = kit.template, roles = t.organization.roles.filter(r => r.givesName === false);
  return suppress(roles.map(r => {
    const scores = responses.filter(x => x.role === r.id).map(x => scoreOne(t, x.answers, x.stage)).filter(s => s.complete);
    return { id: r.id, label: r.label, count: scores.length, average: scores.length ? scores.reduce((n, s) => n + s.overall, 0) / scores.length : null };
  }), groupMinimum(t));
}

export function resultsView(ctx) {
  const { kit } = ctx, t = kit.template, all = answersIn(kit), pair = officialPair(kit, all), { official, score: s } = pair, unit = unitNow(kit);
  if (!s) return unitPick(kit) + card("No official result yet", "<p>PACT needs one complete form from the role the template names.</p>", "chosen");
  const group = groupReport(kit, pair.people), named = pair.people.filter(r => r !== official && roleOf(kit, r.role).givesName), head = headlineFor(t, s.level), gap = biggestGap(s);
  // Someone whose team was joined with a person who gave only a role isn't listed alone. Subtracting would give that person away.
  const joined = teamColumns(t, all).columns.filter(c => !c.official && c.people.some(r => !roleOf(kit, r.role).givesName)).flatMap(c => c.people), listed = named.filter(r => !joined.includes(r));
  return `${unitPick(kit)}<section class="card chosen"><h2>${esc(unit?.name || kit.demo?.unit || t.identity.name)}</h2><p class="number">${Math.round(s.overall)} ${levelChip(t, s.level)}</p>
      ${head ? `<p><strong>${esc(head.label)}.</strong> ${esc(head.text)}</p>` : ""}<p>Official result: ${esc(roleOf(kit, official.role).label)}, ${niceDate(official.date)}.${pair.earlier ? ` ${changeText(pair)} since ${niceDate(pair.before.date)}.` : ""}${gap.length && gap.length < s.sections.length ? ` Biggest gap: ${esc(gap.join(", "))}.` : ""}</p>
      ${heldBack(s)}</section>
    <div class="grid wide">${card("What to fix first", fixList(t, s))}
      ${card("Sections", s.sections.map(x => bar(esc(x.name), x.score)).join(""))}
      ${card("Teams, from the official form", measuredBars(t, s.teams))}
      ${s.meters.map(m => card(esc(m.name), measuredBars(t, [m]) + contentOf(t, "starting-number").map(c => `<p><strong>${esc(c.label)}:</strong> ${esc(numberLine(c, official))}</p>`).join(""))).join("")}
      ${card("Others who gave a name", listed.length ? `<ul class="results">${listed.map(r => { const x = scoreOne(t, r.answers, r.stage); return `<li>${esc(roleOf(kit, r.role).label)}, ${niceDate(r.date)}: <strong>${Math.round(x.overall)}</strong> ${levelChip(t, x.level)}</li>`; }).join("")}</ul>` : quiet(named.length ? "Counted with a team, so a smaller group can't be worked out." : "Nobody yet."))}
      ${card("People who gave only a role", groupList(group))}
      ${contentOf(t, "value-calculator").map(c => card(esc(c.label), `${text("worth", esc(c.ask), kit.ui.worth, "worth", c.id)}<p id="worth-says" role="status">${esc(worthText(c, kit.ui.worth))}</p>`)).join("")}</div>`;
}
const worthText = (c, v) => { const n = Number(String(v || "").replace(/[$,\s]/g, "")); return n > 0 && Number.isFinite(n) ? c.text.replace("{amount}", Math.round(n * c.rate).toLocaleString("en-US")) : c.empty; };
export const resultInputs = { worth(ctx, id, v) { ctx.kit.ui.worth = v; const out = document.getElementById("worth-says"); if (out) out.textContent = worthText(contentOf(ctx.kit.template, "value-calculator").find(c => c.id === id), v); } };
const groupList = g => `<ul class="results">${g.groups.map(x => `<li><strong>${esc(x.label)}</strong>: ${x.hidden ? "hidden, because the group is too small" : x.count ? `${count(x.count, "person", "people")}, average ${Math.round(x.average)}` : "nobody yet"}</li>`).join("")}</ul>${quiet(`Groups under ${g.minimum} people are hidden.`)}`;

// ---------- The five review tests, in order ----------

export function reviewView(ctx) {
  const { kit } = ctx, t = kit.template, all = answersIn(kit, unitsOf(kit)[0]), ui = (kit.ui.review ||= { stage: t.stages[0].id, people: 1, best: null }), min = groupMinimum(t);
  const head = (n, title, line) => `<h2 class="big">Test ${n} of 5: ${title}</h2><p class="lead">${line}</p>`;

  // 1. Stage change
  const most = t.stages.reduce((a, b) => (questionsFor(t, { stage: b.id }).length > questionsFor(t, { stage: a.id }).length ? b : a)), here = questionsFor(t, { stage: ui.stage }), full = questionsFor(t, { stage: most.id });
  const added = t.items.filter(i => i.hiddenAt?.length), both = full.filter(i => !i.hiddenAt?.length);
  const earlier = kit.demo.sharedOnly?.earlier, later = officialOf(t, all);
  const shared = r => { const got = both.map(i => scaleOf(t, i).options.find(o => o.value === r.answers[i.id])?.points ?? 0); return (100 * got.reduce((a, b) => a + b, 0)) / (both.length * Math.max(...scaleOf(t, both[0]).options.map(o => o.points ?? 0))); };
  const one = `${head(1, "the number of questions changes with the stage", "A place that has just begun can't answer everything yet.")}
    ${row(...t.stages.map(s => btn(esc(s.label), "r-stage", s.id, { on: s.id === ui.stage })))}
    <div class="grid wide">${card("Questions at this stage", `<p class="number">${here.length}</p><p>${here.length < full.length ? `${full.length - here.length} fewer than the full ${full.length}.` : "The full list."}</p>`)}
      ${card(`The ${added.length} that come later`, list(added.map(i => esc(i.text))))}
      ${earlier ? card("Comparing an early round with a later one", `<p>Only the ${both.length} questions both rounds share are compared.</p>${bar(niceDate(earlier.date), shared(earlier))}${bar(niceDate(later.date), shared(later))}<p>The ${added.length} extra questions are listed apart. Each round keeps its own official score.</p>`) : ""}</div>`;

  // 2. No scores means no empty score cards
  const plain = ctx.samples.find(k => !(k.template.rules || []).length && k.demo?.rounds);
  const two = `${head(2, "a project with no scores shows no empty colors", "This is the results page of another sample, exactly as it appears there.")}
    ${plain ? `<div class="framed">${themesView({ ...ctx, kit: plain }, true)}</div>` : card("", "<p>The sample without scores isn't shown here.</p>")}`;

  // 3. One person, two people, and back to one
  const p = kit.demo.privacyDemo, team = all.filter(r => r.role === p.role).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 2);
  const inView = ui.people === 2 ? team : team.slice(0, 1), filtered = ui.people === "back", safe = !filtered || filterIsSafe(2, 1, min);
  const g = suppress([{ id: p.role, label: roleOf(kit, p.role).label, count: inView.length, average: inView.reduce((n, r) => n + scoreOne(t, r.answers, r.stage).overall, 0) / inView.length }], min), it = g.groups[0], show = !it.hidden && safe;
  const three = `${head(3, "one answer, then two, then filtered back to one", "Nobody's answer may show, in any of the four places it could leak.")}
    ${row(btn("1 person answered", "r-people", 1, { on: ui.people === 1 }), btn("2 people answered", "r-people", 2, { on: ui.people === 2 }), btn(`2 people, then the filter "${esc(p.filter)}"`, "r-people", "back", { on: filtered }))}
    <div class="grid">${[["Chart", show ? bar(esc(it.label), it.average) : ""], ["Total", show ? `<p>${count(it.count, "person", "people")}</p>` : ""], ["Exported file", show ? `<p>${esc(it.label)}, ${it.count} people, average ${Math.round(it.average)}</p>` : ""], ["What an AI would get", show ? `<p>A group of ${it.count}, average ${Math.round(it.average)}. No single answers.</p>` : ""]].map(([title, body]) => card(title, body || `<p>${status("none", "Hidden")}</p><p>${filtered ? "This filter would leave one person in view." : "Too few people."}</p>`)).join("")}</div>`;

  // 4. A rule change keeps the meaning of old reports
  const rule = levelRule(t), start = rule.bands[0].from, live = copyOf(rule), top = ui.best ?? start; live.bands[0].from = top;
  const frozen = scoreOne(t, later.answers, later.stage), now = scoreOne({ ...t, rules: t.rules.map(r => (r === rule ? live : r)) }, later.answers, later.stage);
  const four = `${head(4, "changing a rule keeps the meaning of old reports", `${esc(upper(rule.bands[0].band))} starts at ${start} today. Move it and watch which report changes.`)}
    ${row(...[start - 10, start, start + 10, start + 15].map(n => btn(`Starts at ${n}`, "r-best", n, { on: n === top })))}
    <div class="grid wide">${card("Frozen report", `<p class="quiet">Saved ${niceDate(later.date)}, rules version ${esc(t.version)}</p><p class="number">${frozen.overall.toFixed(1)} ${levelChip(t, frozen.level)}</p><p>${esc(upper(rule.bands[0].band))} meant ${start} or more. This report never changes.</p>`)}
      ${card("Live view", `<p class="quiet">Uses today's rules${top === start ? "" : ", changed just now"}</p><p class="number">${now.overall.toFixed(1)} ${levelChip(t, now.level, live)}</p><p>${esc(upper(rule.bands[0].band))} means ${top} or more.</p>${now.reasons.filter(r => r.changed).map(r => `<p>${esc(r.explain)}</p>`).join("")}`)}</div>`;

  // 5. Advice without a source
  const advice = [...frozen.fixes.slice(0, 2).map(f => ({ text: f.text, source: `Question ${f.id}, template version ${t.version}` })), { text: kit.demo.unsourced.text, from: kit.demo.unsourced.from }];
  const five = `${head(5, "advice with no source is flagged", "Every recommendation has to say where it came from.")}
    <div class="grid wide">${advice.map(a => card("", `<p><strong>${esc(a.text)}</strong></p><p>${a.source ? `${status("good", "Source")} ${esc(a.source)}` : `${status("bad", "No source")} ${esc(a.from)}. It can't go into a report or a plan until someone adds a source.`}</p>`)).join("")}</div>`;
  return `<section class="card chosen"><h2>Five tests, in order</h2><p>Each one uses the real shared rules on made-up answers. Scroll down and try the buttons.</p></section>${one}${two}${three}${four}${five}`;
}

// ---------- Comments, with no scores and no colors ----------

export function themesView(ctx, bare) {
  const { kit } = ctx, rounds = kit.demo.rounds, min = groupMinimum(kit.template), ui = kit.ui, at = bare ? 0 : ui.round ?? 0, r = rounds[at];
  const enough = n => n >= min;
  const shown = r => (enough(r.count) ? r.themes.filter(x => enough(x.count)) : []);
  const names = [...new Set(rounds.flatMap(x => shown(x).map(y => y.name)))];
  const body = !enough(r.count) ? card("Not enough answers to show", `<p>Fewer than ${min} people answered. PACT shows nothing from this round, not even the themes.</p>`)
    : `<div class="grid wide">${shown(r).map(x => card(esc(x.name), `<p>${min} or more people said this.</p><blockquote>${esc(x.quote)}</blockquote>`)).join("")}</div>${shown(r).length < r.themes.length ? quiet(`Other themes came from fewer than ${min} people, so they aren't shown.`) : ""}`;
  if (bare) return body;
  const own = (kit.sentIn || []).length;
  return `<section class="card chosen"><h2>What people said</h2><p>Themes in people's own words. This project has no scores.</p></section>
    ${row(...rounds.map((x, i) => btn(esc(x.label), "round", i, { on: i === at })))}${body}
    ${card("Round by round", `<ul class="results">${names.map(n => `<li><strong>${esc(n)}</strong>: ${rounds.filter(x => enough(x.count)).map(x => `${esc(x.label)}, ${shown(x).some(y => y.name === n) ? "came up" : "not shown"}`).join("; ")}</li>`).join("")}</ul><p>Rounds are compared as groups. PACT never matches a person from one round to the next.</p>`)}
    ${own ? card("Your own try", `<p>${count(own, "form")} sent. ${own < min ? `Hidden until ${min} people answer.` : "Enough people answered, but nobody has grouped these comments into themes yet."}</p>`) : ""}`;
}

// ---------- A new project's own answers ----------

export function ownView(ctx) {
  const { kit } = ctx, t = kit.template, got = kit.sentIn || [], min = groupMinimum(t);
  if (t.organization?.perspectives) return kit.live ? card("Forms sent", `<p>${kit.live.submissions.length} of ${t.organization.perspectives.length} sides have sent a form. Comparing them needs a rule you haven't set yet.</p>`, "chosen") : card("No answers yet", `<p>Results appear here once people answer.</p><p><a class="button main" href="${ctx.link("collect", "forms")}">Open the forms</a></p>`, "chosen");
  if (!got.length) return card("No answers yet", `<p>Results appear here once people answer.</p><p><a class="button main" href="${ctx.link("collect", "forms")}">Open the form</a></p>`, "chosen");
  if (got.length < min) return card(`${got.length} of ${min} needed`, `<p>Hidden. PACT waits for at least ${min} people before it shows anything, so nobody can be picked out.</p><p><a class="button main" href="${ctx.link("collect", "forms")}">Answer again as someone else</a></p>`, "chosen");
  return `<section class="card chosen"><h2>${count(got.length, "person", "people")} answered</h2><p>Shown together, with no names.</p></section>
    <div class="grid wide">${t.items.map(i => { const said = got.map(g => g.answers[i.id]).filter(Boolean).sort(), scale = scaleOf(t, i);
      if (said.length < min) return card(esc(i.text), quiet(`Hidden. Fewer than ${min} people answered this one.`));
      if (!scale?.options.length) return card(esc(i.text), said.map(x => `<blockquote>${esc(x)}</blockquote>`).join(""));
      const g = suppress(scale.options.map(o => ({ id: o.value, label: o.label, count: said.filter(x => x === o.value).length })), min);
      return card(esc(i.text), list(g.groups.map(x => `${esc(x.label)}: ${x.hidden ? "hidden, too few" : x.count}`))); }).join("")}</div>`;
}

// ---------- One dashboard, two decisions ----------

export function dashboardView(ctx) {
  const { kit } = ctx, d = kit.demo.dashboard, briefs = kit.template.briefs.filter(b => b.rules?.length), ui = (kit.ui.dash ||= { brief: briefs[0].id, counts: {}, checks: Object.fromEntries(d.checks.map(c => [c.id, true])) });
  const figures = { areas: d.areas.map(a => ({ ...a, validResponses: a.id in ui.counts ? ui.counts[a.id] : a.validResponses })), groups: d.groups, checks: ui.checks };
  const unsure = d.areas.find(a => a.validResponses === null);
  const answer = b => runBrief(b, figures).map(r => {
    if (r.kind === "areas") {
      const low = r.areas.filter(a => a.status !== "clear"), a = low[0], line = r.scoreTest.lt, need = r.countTest.gte;
      if (!a) return ["No area is below the line", `Every area scored ${line}% or more.`, "Nothing to fix first under this rule.", "good"];
      const says = `${esc(a.label)} scored ${a.score}%, below the ${line}% line.`;
      return a.status === "flagged" ? [`Start with ${esc(a.label.toLowerCase())}`, `${says} ${a.validResponses} people answered about it, and the rule needs ${need}. Both conditions are met.`, esc(b.nextStep), "good"]
        : a.status === "too-few" ? ["Not enough answers yet", `${says} Only ${a.validResponses} people answered about it, and the rule needs ${need}.`, `Ask more people about ${esc(a.label.toLowerCase())} before changing anything.`, "watch"]
        : [`${esc(a.label)} looks weakest, but don't act yet`, `${says} The rule also needs ${need} valid answers about it, and that count is missing. The ${d.responded} of ${d.invited} who took part can't stand in for it.`, `Find out how many people answered the questions about ${esc(a.label.toLowerCase())}.`, "watch"];
    }
    const says = `${esc(r.high.label)} scored ${r.high.score}% and ${esc(r.low.label.toLowerCase())} ${r.low.score}%. That is ${r.gap} points apart, and the rule starts at ${r.level?.gap ?? r.rule.levels[0].gap}.`;
    return r.status === "check-first" ? ["Check the groups first", `${says} But this isn't confirmed: ${esc(r.unchecked.map(c => d.checks.find(x => x.id === c).label.toLowerCase()).join("; "))}.`, "Finish the checks before anyone discusses the gap.", "watch"]
      : r.status === "clear" ? ["The groups mostly agree", says, "No discussion needed under this rule.", "good"]
      : ["The two groups see this differently", says, `${esc(b.nextStep)} The overall gap can't show which area caused it.`, "good"];
  })[0];
  const panel = (b, glow) => { const [title, why, next, kind] = answer(b); return `<section class="card ${glow ? "chosen" : ""}"><p>${esc(b.label)}</p><h2>${status(kind, title)}</h2><p>${why}</p><p><strong>Next step.</strong> ${next}</p></section>`; };
  const sel = briefs.find(b => b.id === ui.brief), isAreas = sel.rules[0].scope === "section", change = changeCard(d.change), k = d.knowledge;
  return `<h2 class="big">What are you trying to decide?</h2><p class="lead">The numbers stay the same. Your question decides what matters.</p>
    <div class="grid wide">${briefs.map(b => option(esc(b.label), esc(b.rules[0].explain), "brief", b.id, b.id === ui.brief)).join("")}</div>
    <div class="two even"><section class="card"><div class="figures"><div><strong class="number">${d.overall}%</strong><span>overall</span></div><div><strong class="number">${d.responded} of ${d.invited}</strong><span>answered</span></div></div>
        <h3>Areas</h3>${figures.areas.map(a => bar(esc(a.label), a.score, { hot: isAreas && a.status !== "clear" && a.score < sel.rules[0].when?.all[0].score.lt }) + quiet(a.validResponses === null ? "Answers about this: not known" : `${a.validResponses} valid answers`)).join("")}
        <h3>Groups</h3>${d.groups.map(g => bar(esc(g.label), g.score, { hot: !isAreas }) + quiet(`${g.count} people`)).join("")}</section>
      <div class="stacked">${panel(sel, true)}
        ${isAreas && unsure ? card(`How many people answered about ${esc(unsure.label.toLowerCase())}?`, `<p>Change this and watch the advice change.</p>${row(...d.tryCounts.map(n => btn(n === null ? "Not known" : `${n} people`, "count", `${unsure.id}:${n}`, { on: figures.areas.find(a => a.id === unsure.id).validResponses === n })))}`) : ""}
        ${!isAreas ? card("Check these first", `<div class="options">${d.checks.map(c => btn(esc(c.label), "check", c.id, { on: ui.checks[c.id], cls: "full" }) + quiet(esc(c.note))).join("")}</div>`) : ""}
        ${card("Change since last time", change.available ? "" : `<p>${status("none", "Change unavailable")}</p><p>Someone reported ${esc(d.change.claimed)}. PACT won't show it without ${change.missing.map(m => ({ baseline: "a starting number", from: "a start date", to: "an end date", unit: "and a unit" })[m]).join(", ")}.</p>`)}</div></div>
    <h2 class="big">Both questions, side by side</h2><div class="grid wide">${briefs.map(b => panel(b)).join("")}</div>
    <details class="card"><summary><span class="title">See the evidence behind one finding</span></summary><dl>
      <div><dt>What people said</dt><dd>${k.share}% say ${esc(k.statement)} (${esc(k.count)})</dd></div><div><dt>The question</dt><dd>${esc(k.question)}</dd></div><div><dt>The approved source</dt><dd>${esc(k.source)}</dd></div>
      <div><dt>A guess, not a finding</dt><dd>${status("watch", "Hypothesis")} ${esc(k.hypothesis)}</dd></div><div><dt>One thing to try</dt><dd>${esc(k.option)}</dd></div><div><dt>What this can't tell you</dt><dd>${esc(k.notYet)}</dd></div></dl></details>`;
}

export const resultActs = {
  round(ctx, i) { ctx.kit.ui.round = Number(i); },
  brief(ctx, id) { ctx.kit.ui.dash.brief = id; },
  count(ctx, arg) { const [id, n] = arg.split(":"); ctx.kit.ui.dash.counts[id] = n === "null" ? null : Number(n); },
  check(ctx, id) { const c = ctx.kit.ui.dash.checks; c[id] = !c[id]; },
  "r-stage"(ctx, id) { ctx.kit.ui.review.stage = id; },
  "r-people"(ctx, n) { ctx.kit.ui.review.people = n === "back" ? n : Number(n); },
  "r-best"(ctx, n) { ctx.kit.ui.review.best = Number(n); },
};

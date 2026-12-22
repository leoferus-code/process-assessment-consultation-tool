// Discover, for scored projects with teams: every place at once, where teams differ, and one report for each team.
// Every number about people comes from teamColumns(), so nobody who gave only a role ever stands alone.
import { teamColumns, sumOf, columnScores, tallyOf, levelRule, levelOf, scaleOf, questionsFor, groupMinimum } from "./logic.js";
import { esc, list, count, card, quiet, upper, btn, row, status, bar, niceDate } from "./ui.js";
import { unitsOf, unitNow, unitPick, unitWord, answersIn, openUnit, officialPair, changeText, biggestGap, levelChip, contentOf, numberLine, heldBack } from "./units.js";

const and = l => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const nameOf = c => c.names.reduce((a, b, i, all) => (i === all.length - 1 ? `${a} and ${b}` : `${a}, ${b}`));
const chipFor = (t, n) => (n === null ? status("none", "Not shown") : levelChip(t, levelOf(levelRule(t), n)));
const line = (t, label, n) => (n === null ? `<p>${label}: ${status("none", "not shown")}</p>` : bar(label, n, { shown: `${Math.round(n)}% ${chipFor(t, n)}` }));
const ruleFor = t => (t.rules || []).find(r => r.kind === "gap" && r.between === "groups" && r.enabled !== false);

// ---------- Every place ----------

export function unitsView(ctx) {
  const { kit } = ctx, t = kit.template, bands = levelRule(t).bands.map(b => b.band), sort = (kit.ui.sort ||= "low"), word = unitWord(kit);
  const all = unitsOf(kit).map(u => ({ u, p: officialPair(kit, answersIn(kit, u)) }));
  const newest = x => [...x.p.people.map(r => r.date)].sort().at(-1) || "";
  const rank = { low: (a, b) => (a.p.score?.overall ?? 999) - (b.p.score?.overall ?? 999), date: (a, b) => (newest(a) < newest(b) ? 1 : -1), name: (a, b) => (a.u.name < b.u.name ? -1 : 1) }[sort];
  const one = ({ u, p }) => { const s = p.score, gap = s && biggestGap(s), open = s && t.items.filter(i => i.mustHave && s.fixes.some(f => f.id === i.id)).map(i => i.id);
    return `<section class="card"><h2>${esc(u.name)}</h2>${s ? `<p class="number">${Math.round(s.overall)} ${levelChip(t, s.level)}</p><p>${niceDate(p.official.date)}. ${changeText(p)}.</p>
      <p><strong>Biggest gap:</strong> ${esc(gap.length === s.sections.length ? "every section is level" : and(gap) || "none")}</p><p><strong>Must-haves open:</strong> ${esc(open.join(", ") || "none")}</p>` : `<p>${status("none", "No official score yet")}</p>`}
      <p>${count(p.people.length, "person has", "people have")} answered.</p>${row(btn(`Open ${esc(u.name)}`, "unit-open", u.id, { main: true }))}</section>`; };
  return `${kit.demo.tour && !ctx.tour() ? `<section class="card split"><span><strong>New here?</strong> A guided tour follows one ${esc(word)} in ${kit.demo.tour.length} short steps. Nothing you do in it is kept.</span>${btn("Start the tour", "tour-go", 0)}</section>` : ""}
    <section class="card chosen"><div class="figures">${bands.map(b => `<div><strong class="number">${all.filter(x => x.p.score?.level === b).length}</strong><span>${levelChip(t, b)}</span></div>`).join("")}<div><strong class="number">${all.filter(x => !x.p.score).length}</strong><span>No official score</span></div></div></section>
    ${row(...[["low", "Lowest score first"], ["date", "Newest first"], ["name", "By name"]].map(([id, label]) => btn(label, "unit-sort", id, { on: sort === id })))}
    <div class="grid wide">${all.sort(rank).map(one).join("")}</div>`;
}

// ---------- Counts for one question ----------

const mix = (t, item, x) => `<span class="mix">${scaleOf(t, item).options.map((o, i) => (x.counts[i] ? `<span>${esc(o.label)} <strong>${x.counts[i]}</strong></span>` : "")).join("")}</span>`;
const must = i => (i.mustHave ? ` ${status("watch", "Must-have")}` : "");
const mixedStages = (t, people) => new Set(people.map(r => questionsFor(t, { stage: r.stage }).map(i => i.text).join("|"))).size > 1;
const stageNote = `<p class="note"><strong>Check the stage.</strong> People chose different stages, so some saw different wording. Compare with care.</p>`;
const asked = (t, g) => questionsFor(t, { stage: (g.official || g.columns[0].people[0]).stage });

// ---------- Where teams differ ----------

export function differences(t, columns, items, rule = ruleFor(t)) {
  const least = Math.min(...(rule?.levels || [{ gap: 25 }]).map(l => l.gap)), most = Math.max(...(rule?.levels || [{ gap: 60 }]).map(l => l.gap));
  const rows = items.map(item => ({ item, each: columns.map(c => sumOf(t, [c], item)) })).filter(r => r.each.filter(Boolean).length > 1).map(r => { const sure = r.each.map(x => x?.firm ?? null).filter(x => x !== null); return { ...r, gap: sure.length > 1 ? Math.max(...sure) - Math.min(...sure) : 0 }; });
  const order = (a, b) => b.gap - a.gap || Number(b.item.mustHave || 0) - Number(a.item.mustHave || 0) || a.item.order - b.item.order;
  return { least, most, rows, big: rows.filter(r => r.gap >= most - 1e-9).sort(order), small: rows.filter(r => r.gap >= least - 1e-9 && r.gap < most - 1e-9).sort(order), close: rows.filter(r => r.gap < least - 1e-9) };
}
export function differView(ctx) {
  const { kit } = ctx, t = kit.template, g = teamColumns(t, answersIn(kit)), off = (kit.ui.compare ||= []), id = c => c.ids.join("+");
  const chosen = g.columns.filter(c => !off.includes(id(c))), picks = `${unitPick(kit)}${row(...g.columns.map(c => btn(`${esc(nameOf(c))}${c.official ? "" : ` (${c.people.length})`}`, "differ", id(c), { on: chosen.includes(c) })))}`;
  if (g.columns.length < 2) return `${unitPick(kit)}${card("Nothing to compare yet", `<p>PACT needs the official form and at least ${groupMinimum(t)} more people.</p>`, "chosen")}`;
  if (chosen.length < 2) return `${picks}${card("Choose one more", "<p>Pick at least two, so there is something to compare.</p>", "chosen")}`;
  const items = asked(t, g), d = differences(t, chosen, items), scores = chosen.map(c => ({ c, s: columnScores(t, [c]) })), ranked = scores.filter(x => x.s.overall !== null).sort((a, b) => b.s.overall - a.s.overall);
  const unsure = items.map(i => ({ i, x: sumOf(t, chosen, i) })).filter(r => r.x?.unsure).sort((a, b) => b.x.unsure - a.x.unsure);
  const each = r => `<div class="block"><p><strong>${esc(r.item.id)}.</strong> ${esc(r.item.text)}${must(r.item)}</p>${chosen.map((c, i) => (r.each[i]?.firm === null || !r.each[i] ? `<p class="quiet">${esc(nameOf(c))}: ${r.each[i] ? "not sure" : "not shown"}</p>` : bar(esc(nameOf(c)), r.each[i].firm))).join("")}</div>`;
  const hi = ranked[0], lo = ranked.at(-1), spread = hi && lo ? Math.round(hi.s.overall) - Math.round(lo.s.overall) : 0;
  return `${picks}
    <section class="card chosen"><h2>What this shows</h2><p>${d.big.length ? `There ${d.big.length === 1 ? "is" : "are"} <strong>${count(d.big.length, "big gap")}</strong>, out of ${d.rows.length} questions.` : "There are no big gaps."} ${d.small.length ? `${upper(count(d.small.length, "smaller one"))}.` : ""}</p>
      <p>${spread ? `${esc(nameOf(hi.c))}: highest view, at ${Math.round(hi.s.overall)}. ${esc(nameOf(lo.c))}: lowest, at ${Math.round(lo.s.overall)}.` : "Their total scores are about the same."}</p>
      ${d.big.some(r => r.item.mustHave) ? `<p><strong>Must-haves they see differently:</strong> ${esc(d.big.filter(r => r.item.mustHave).map(r => r.item.id).join(", "))}. Ask to see proof.</p>` : ""}</section>
    ${mixedStages(t, chosen.flatMap(c => c.people)) ? stageNote : ""}
    <div class="grid wide">${card("Total, as each one sees it", scores.map(({ c, s }) => line(t, esc(nameOf(c)), s.overall)).join(""))}
      ${card("Big gaps", d.big.length ? d.big.slice(0, 6).map(each).join("") + (d.big.length > 6 ? `<details><summary><span class="title">Show the other ${d.big.length - 6}</span></summary>${d.big.slice(6).map(each).join("")}</details>` : "") : `<p>Nobody is ${d.most} points apart.</p>`)}</div>
    ${d.small.length ? `<details class="card"><summary><span class="title">Smaller gaps</span> <span class="quiet">${d.small.length}</span></summary>${d.small.map(each).join("")}</details>` : ""}
    ${unsure.length ? `<details class="card"><summary><span class="title">What people don't know</span> <span class="quiet">${count(unsure.length, "question")}</span></summary><p>"Not sure" often means nobody told that person.</p>${list(unsure.map(r => `<strong>${esc(r.i.id)}.</strong> ${esc(r.i.text)} <strong>${r.x.unsure} of ${r.x.total} not sure.</strong>`), "spaced")}</details>` : ""}
    ${d.close.length ? `<details class="card"><summary><span class="title">Where they mostly agree</span> <span class="quiet">${count(d.close.length, "question")}</span></summary>${list(d.close.map(r => { const x = sumOf(t, chosen, r.item); return `<strong>${esc(r.item.id)}.</strong> ${esc(r.item.text)} <strong>${Math.round(x.percent)}%</strong>`; }), "spaced")}</details>` : ""}
    ${quiet(teamsRule(t))}`;
}
const teamsRule = t => `A team with fewer than ${groupMinimum(t)} people is joined with another team, so nobody's answers stand alone.`;

// ---------- One report for each team, all with the same facts ----------

function facts(kit, g) {
  const t = kit.template, p = officialPair(kit), items = asked(t, g), all = columnScores(t, g.columns), cols = g.columns.map(c => ({ name: nameOf(c), s: columnScores(t, [c]) }));
  const block = (title, pick) => `<div class="block"><p><strong>${esc(title)}</strong></p>${[...cols, { name: "Everyone", s: all }].map(c => line(t, esc(c.name), pick(c.s))).join("")}</div>`;
  return `<details class="card"><summary><span class="title">The full facts</span> <span class="quiet">The same in every team's report</span></summary>
    <h3>Who answered</h3><p>${g.columns.map(c => (c.official ? esc(nameOf(c)) : `${esc(nameOf(c))} (${c.people.length})`)).join(", ")}.${g.hidden ? ` ${upper(count(g.hidden, "more answer is", "more answers are"))} not shown, because it could point to one person.` : ""}</p><p>${teamsRule(t)}</p>
    ${p.official ? `<h3>Official score</h3><p><strong>${Math.round(p.score.overall)} of 100</strong> ${levelChip(t, p.score.level)} ${niceDate(p.official.date)}. ${esc(t.stages?.find(s => s.id === p.official.stage)?.label || "")}.</p>${heldBack(p.score)}${contentOf(t, "starting-number").map(c => `<p><strong>${esc(c.label)}:</strong> ${esc(numberLine(c, p.official))}</p>`).join("")}` : ""}
    <h3>Scores by area</h3><div class="pairs">${t.sections.map((s, i) => block(s.name, v => v.sections[i].score)).join("")}${all.meters.map((m, i) => block(m.name, v => v.meters[i].score)).join("")}${all.teams.map((x, i) => block(`${x.name} work`, v => v.teams[i].score)).join("")}</div>
    <h3>Every question</h3><p>How many people gave each answer.</p>${t.sections.map(s => `<h3>${esc(s.name)}</h3>${items.filter(i => i.section === s.id && sumOf(t, g.columns, i)).map(i => `<div class="block"><p><strong>${esc(i.id)}.</strong> ${esc(i.text)}${must(i)}</p><dl class="mixes">${g.columns.map(c => `<div><dt>${esc(nameOf(c))}</dt><dd>${tallyOf(t, c, i) ? mix(t, i, sumOf(t, [c], i)) : "Not shown"}</dd></div>`).join("")}</dl></div>`).join("")}`).join("")}
    <h3>How the numbers work</h3><p>${esc(levelRule(t).explain)}</p>${t.rules.filter(r => r.kind === "cap" && r.enabled !== false).map(r => `<p>${esc(r.explain)}</p>`).join("")}</details>`;
}

export function teamReport(kit, report) {
  const t = kit.template, g = teamColumns(t, answersIn(kit)), all = columnScores(t, g.columns), items = asked(t, g), lead = report.roles.some(r => (t.rules || []).some(x => x.kind === "select" && x.from.role === r));
  // The report for the official role's own team shows the official form too, unless that team was joined with another.
  const own = g.columns.filter(c => (lead ? c.official || (c.ids.length === 1 && c.ids[0] === report.id) : c.ids.includes(report.id))), rest = g.columns.filter(c => !own.includes(c)), has = own.length > 0;
  const joined = own.find(c => c.ids.length > 1), alone = lead && own.length === 1 && own[0].official, who = joined ? nameOf(joined) : alone ? nameOf(own[0]) : report.people, base = has ? own : g.columns;
  const mineS = has ? columnScores(t, own) : null, restS = has && rest.length ? columnScores(t, rest) : null, p = officialPair(kit), rule = levelRule(t), best = rule.bands[0].band;
  const q = items.filter(i => sumOf(t, base, i)), mine = q.filter(i => i.team === report.team).map(item => ({ item, t: sumOf(t, base, item), e: sumOf(t, g.columns, item) })), first = Number;
  const good = mine.filter(x => levelOf(rule, x.t.percent) === best).sort((a, b) => b.t.percent - a.t.percent || b.e.percent - a.e.percent).slice(0, 4), weak = mine.filter(x => levelOf(rule, x.t.percent) !== best).sort((a, b) => a.t.percent - b.t.percent || first(b.item.mustHave) - first(a.item.mustHave)).slice(0, 4);
  const ask = (x, a, b, label) => `<div class="block"><p><strong>${esc(x.item.id)}.</strong> ${esc(x.item.text)}${must(x.item)}</p>${line(t, esc(has ? who : "Everyone"), a)}${b === null || !has || !rest.length ? "" : line(t, label, b)}</div>`;
  const least = Math.min(...(ruleFor(t)?.levels || [{ gap: 25 }]).map(l => l.gap)), gaps = restS ? q.map(item => ({ item, a: sumOf(t, own, item)?.firm ?? null, b: sumOf(t, rest, item)?.firm ?? null })).filter(x => x.a !== null && x.b !== null && Math.abs(x.a - x.b) >= least).map(x => ({ ...x, d: x.a - x.b })) : [];
  const lower = gaps.filter(x => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 2), higher = gaps.filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 2);
  const unsure = q.map(item => ({ item, e: sumOf(t, g.columns, item) })).filter(x => x.e.unsure).sort((a, b) => b.e.unsure - a.e.unsure).slice(0, 3), fixes = mine.filter(x => x.e.percent < 100 - 1e-9).sort((a, b) => first(b.item.mustHave) - first(a.item.mustHave) || a.e.percent - b.e.percent).slice(0, 5);
  const big = (n, label) => `<div><strong class="number">${n === null ? "None" : Math.round(n)}</strong><span>${n === null ? "" : `${chipFor(t, n)} `}${label}</span></div>`, stage = (g.official || g.columns[0].people[0]).stage;
  return `<article class="stacked report"><section class="card chosen"><p>${esc(t.identity.name)}: report for ${esc(report.label.toLowerCase())}</p><h2>${esc(unitNow(kit)?.name || t.identity.name)}</h2>
      <div class="figures"><div><strong class="number">${p.score ? Math.round(p.score.overall) : "None"}</strong><span>${p.score ? `${levelChip(t, p.score.level)} official score` : "No official score yet"}</span></div>${has && !alone && mineS.overall !== null ? big(mineS.overall, `average from ${esc(who)}`) : ""}${all.overall !== null ? big(all.overall, `average of everyone (${g.count})`) : ""}</div>
      ${!has ? "<p>Not enough people from this team have answered to show it alone. This report uses everyone's answers.</p>" : joined ? `<p>To protect one person's answers, this team is joined with another. "${esc(who)}" means both together.</p>` : alone ? "<p>This report uses the official form. No other group here is large enough to show alone.</p>" : ""}</section>
    ${card("The big picture", `<div class="pairs">${t.sections.map((s, i) => `<div class="block"><p><strong>${esc(s.name)}</strong></p>${line(t, esc(has ? who : "Everyone"), (mineS || all).sections[i].score)}${restS ? line(t, "Everyone else", restS.sections[i].score) : ""}</div>`).join("")}</div>`)}
    <div class="grid wide">${card(`Strengths in ${esc(report.work)} work`, good.length ? good.map(x => ask(x, x.t.percent, x.e.percent, "Everyone")).join("") : `<p>Nothing in this team's work is ${esc(upper(best))} yet.</p>`)}
      ${card(`Weak spots in ${esc(report.work)} work`, weak.length ? weak.map(x => ask(x, x.t.percent, x.e.percent, "Everyone")).join("") : `<p>None. Everything in this team's work is ${esc(upper(best))}.</p>`)}
      ${restS ? card(`${esc(who)}: seen differently`, `<p>The biggest gaps of ${least} points or more. "Not sure" is left out.</p>${lower.length ? `<h3>Rated lower than everyone else</h3>${lower.map(x => ask(x, x.a, x.b, "Everyone else")).join("")}` : ""}${higher.length ? `<h3>Rated higher than everyone else</h3>${higher.map(x => ask(x, x.a, x.b, "Everyone else")).join("")}` : ""}${gaps.length ? "" : "<p>There are no gaps that large.</p>"}`) : ""}
      ${card("What people are not sure about", unsure.length ? list(unsure.map(x => `<strong>${esc(x.item.id)}.</strong> ${esc(x.item.text)} <strong>${x.e.unsure} of ${x.e.total} not sure.</strong>`), "spaced") : "<p>Nobody answered \"Not sure\".</p>")}</div>
    ${card(`Suggested fixes for ${esc(report.work)} work`, `<p>These are suggestions, not facts. Must-haves come first.</p>${fixes.length ? `<ol class="spaced">${fixes.map(x => `<li>${esc(x.item.fixAt?.[stage] || x.item.fix)} <span class="quiet">Question ${esc(x.item.id)}${x.item.mustHave ? ", a must-have" : ""}. Everyone: ${Math.round(x.e.percent)}%</span></li>`).join("")}</ol>` : "<p>Nothing is open in this team's work.</p>"}`)}
    ${facts(kit, g)}</article>`;
}
export const teamReports = t => (t.reports || []).filter(r => r.type === "team-report");
export function reportsView(ctx) {
  const { kit } = ctx, t = kit.template, reports = teamReports(t), g = teamColumns(t, answersIn(kit)), now = kit.ui.report || reports[0].id, shown = now === "all" ? reports : reports.filter(r => r.id === now);
  if (!g.columns.length) return `${unitPick(kit)}${card("Not enough answers yet", "<p>A report now would show one person's answers. Wait for more results.</p>", "chosen")}`;
  const pair = g.columns.some(c => !c.official && c.people.length === 2);
  return `${unitPick(kit)}${row(...reports.map(r => btn(esc(r.label), "report", r.id, { on: now === r.id })), btn(`All ${reports.length}`, "report", "all", { on: now === "all" }))}
    <p class="note"><strong>Read it before you share it.</strong> Answers are grouped by team.${pair ? " A group here has only two people, so they may guess each other's answers." : ""} If a whole team gives the same answer, readers will know it. To print, use "Print view" at the top.</p>
    ${mixedStages(t, g.columns.flatMap(c => c.people)) ? stageNote : ""}${shown.map(r => teamReport(kit, r)).join("")}`;
}

export const teamActs = {
  "unit-open"(ctx, id) { openUnit(ctx.kit, id); ctx.open("discover", "results"); },
  "unit-sort"(ctx, id) { ctx.kit.ui.sort = id; },
  differ(ctx, id) { const off = ctx.kit.ui.compare; if (off.includes(id)) off.splice(off.indexOf(id), 1); else off.push(id); },
  report(ctx, id) { ctx.kit.ui.report = id; },
};

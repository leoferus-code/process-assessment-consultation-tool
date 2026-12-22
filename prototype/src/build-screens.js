// Build: start from a survey you have, edit one project three ways, and approve an add-on.
import { validateTemplate, groupMinimum, suppress, PRIVACY_FLOOR } from "./logic.js";
import { esc, list, count, card, quiet, btn, row, option, text, pickList, status, copyOf } from "./ui.js";
import { formsOf } from "./collect.js";

// ---------- Start from a survey you already have ----------

const surveyState = kit => (kit.ui.survey ||= { began: Date.now(), decision: kit.demo.survey.decision, people: kit.demo.survey.people, success: kit.demo.survey.success, picks: {}, values: {}, answers: {}, log: [], finished: null });
const clock = ms => { const s = Math.round(ms / 1000); return s < 60 ? count(s, "second") : `${count(Math.floor(s / 60), "minute")} ${s % 60 ? count(s % 60, "second") : ""}`.trim(); };
const note = (u, what) => u.log.push({ at: Date.now() - u.began, what });

export function surveyView(ctx) {
  const { kit } = ctx, t = kit.template, d = kit.demo.survey, u = surveyState(kit), item = id => t.items.find(i => i.id === id);
  const left = d.suggestions.filter(s => !u.picks[s.id]).length + d.questions.filter(q => !u.answers[q.id]).length, again = d.questions.find(q => "followUp" in q);
  const value = s => u.values[s.id] ?? s.value;
  const said = { yes: "Accepted", no: "Rejected", fixed: "Corrected by you" };
  if (u.finished !== null) return `<section class="card chosen"><h2>${status("good", "Survey checked")}</h2><p>It took ${clock(u.finished)}, with ${count(u.log.length, "decision")} from you.</p></section>
    <div class="grid wide">${card("What you changed", list(d.suggestions.filter(s => u.picks[s.id] === "fixed").map(s => `${esc(s.setting)}: "${esc(s.value)}" became "${esc(value(s))}"`)) || quiet("Nothing."))}
      ${card("What you rejected", d.suggestions.some(s => u.picks[s.id] === "no") ? list(d.suggestions.filter(s => u.picks[s.id] === "no").map(s => `${esc(s.setting)}: ${esc(s.value)}`)) : quiet("Nothing."))}
      ${card("What you accepted", list(d.suggestions.filter(s => u.picks[s.id] === "yes").map(s => `${esc(s.setting)}: ${esc(value(s))}`)))}
      ${card("What you answered", list(d.questions.map(q => `${esc(q.ask)} <strong>${esc(u.answers[q.id])}</strong>`)))}
      ${again && u.answers[again.id] === again.options[again.followUp] ? card("The second collection", `<p>${esc(d.second)}</p>`) : card("One collection only", "<p>You said you won't ask again, so no second round is set up.</p>")}
      ${card("Preview each person's form", `<p>Your wording is on every form, unchanged.</p>${row(...formsOf(kit).map(f => btn(esc(f.label), "preview", f.key)))}`)}
      ${card("Every decision, with its time", `<ul class="results">${u.log.map(l => `<li>${clock(l.at)}: ${esc(l.what)}</li>`).join("")}</ul>`)}</div>${row(btn("Do it again from the start", "survey-again"))}`;
  return `<p class="lead">${esc(d.title)}. Your wording stays exactly as you wrote it. Nothing is used until you accept it.</p>
    <details class="card" open><summary><span class="title">What you told PACT</span></summary>${text("s-decision", "The decision", u.decision, "survey-said", "decision", { long: true })}${text("s-people", "Who takes part", u.people, "survey-said", "people")}${text("s-success", "What success looks like", u.success, "survey-said", "success", { long: true })}</details>
    <section class="card chosen"><p class="number">${left ? `${left} left to decide` : "✓ All decided"}</p>${left ? "<p>Go through lists 2 and 3.</p>" : row(btn("Finish and see the summary", "survey-done", "", { main: true }))}</section>
    <div class="three"><section class="card"><h2>1. Your wording</h2>${quiet(`${d.items.length} of ${t.items.length} questions shown, to keep this demo short.`)}${d.items.map(id => `<h3>${esc(`${id} ${item(id).title}`)}</h3><p>${esc(item(id).text)}</p><details><summary>Your ratings</summary>${list(Object.entries(item(id).anchors).reverse().map(([v, x]) => `<strong>${esc(v)}</strong> ${esc(x)}`))}</details>`).join("")}</section>
      <section class="card"><h2>2. PACT suggests</h2>${quiet("Written in advance for this demo. No AI ran.")}${d.suggestions.map(s => `<div class="block"><h3>${s.item ? `${esc(s.item)}. ` : ""}${esc(s.setting)}</h3><p><strong>${esc(value(s))}</strong></p><p>${esc(s.why)} ${status(s.sure === "A guess" ? "watch" : "good", esc(s.sure))}</p>${s.warn ? `<p>${status("watch", esc(s.warn))}</p>` : ""}
        ${u.picks[s.id] ? `<p>${status(u.picks[s.id] === "no" ? "none" : "good", said[u.picks[s.id]])}</p>${row(btn("Undo", "survey-undo", s.id))}`
        : `${s.pick === "sections" ? pickList(`fix-${s.id}`, "Wrong? Choose the right one", [["", "Keep the suggestion"], ...t.sections.map(x => [x.name, x.name])], "", "survey-fix", s.id) : ""}${row(btn("Accept", "survey-pick", `${s.id}:yes`, { main: true }), btn("Reject", "survey-pick", `${s.id}:no`))}`}</div>`).join("")}</section>
      <section class="card"><h2>3. PACT needs to ask</h2>${quiet("Your forms don't answer these.")}${d.questions.map(q => `<div class="block"><h3>${esc(q.ask)}</h3><div class="options">${q.options.map(o => btn(esc(o), "survey-answer", `${q.id}:${o}`, { on: u.answers[q.id] === o, cls: "full" })).join("")}</div></div>`).join("")}${again && u.answers[again.id] === again.options[again.followUp] ? `<p class="note">${esc(d.second)}</p>` : ""}</section></div>`;
}

// ---------- One project, three ways ----------

// Every change is kept as its own record, whichever way it was made, and applied on top of the project.
const WAYS = { wizard: "you, in the settings", helper: "the AI helper, with your yes", file: "an edit to the file" };
export function applyChange(kit, change) {
  const t = copyOf(kit.template), c = change;
  if (c.setting === "minGroup") t.privacy = { ...t.privacy, minGroup: c.value };
  if (c.setting === "intro") { t.content = (t.content || []).filter(x => x.type !== "intro"); if (c.value) t.content.push({ id: "intro", type: "intro", text: c.value }); if (!t.content.length) delete t.content; }
  if (c.setting === "disclaimer") { if (c.value) t.identity.disclaimer = c.value; else delete t.identity.disclaimer; }
  if (c.setting === "addon") { t.modules = (t.modules || []).filter(m => m.id !== c.id); if (c.value) t.modules.push({ id: c.id, enabled: true, version: c.value }); if (!t.modules.length) delete t.modules; }
  if (c.setting === "ratings") t.scales[0].options = c.value;
  kit.template = t;
  kit.changes = [...(kit.changes || []).filter(x => x.setting !== c.setting), ...(c.undo ? [] : [c])];
  kit.touched?.();
}
const has = (kit, setting) => (kit.changes || []).find(c => c.setting === setting);

// Made-up teams, to show what the number does before anyone relies on it. The real rule decides, not this screen.
const TEAMS = [["Team A", 12], ["Team B", 6], ["Team C", 4], ["Team D", 2]].map(([label, n]) => ({ id: label, label, count: n }));
function groupExample(min) {
  const { groups } = suppress(TEAMS, min);
  return `<ul class="results">${groups.map((g, i) => { const n = TEAMS[i].count; return `<li><strong>${g.label}</strong>, ${count(n, "person", "people")} answered: ${g.hidden ? status("none", "Hidden") : status("good", "Results shown")}${g.hidden && n >= min ? `<br><span class="quiet">Big enough, but hidden too. Otherwise you could subtract and work out the small team.</span>` : ""}</li>`; }).join("")}</ul>`;
}

export function waysView(ctx) {
  const { kit, common } = ctx, t = kit.template, u = (kit.ui.ways ||= { ask: null, file: null, problems: [] }), min = groupMinimum(t), f = common.file, h = common.helper;
  const changes = kit.changes || [], ways = Object.keys(WAYS).filter(w => changes.some(c => c.way === w)), blank = t.scales?.[0]?.id === "rating" && !t.scales[0].options.length;
  const asked = h.requests.find(r => r.id === u.ask), added = asked && has(kit, asked.setting)?.request === asked.id;
  return `<p class="lead">There are three ways to change a project. <strong>Most people only need the first one.</strong> Use any of them, in any order. Your changes add up.</p>
    <section class="card chosen"><h2>${changes.length ? `${count(changes.length, "change")} so far` : "No changes yet"}</h2>${changes.length ? `<ul class="results">${changes.map(c => `<li>${status("good", "Kept")} ${esc(c.label)}. <span class="soft">Made by: ${WAYS[c.way]}</span></li>`).join("")}</ul>` : "<p>Try something below. Each change is listed here, with how it was made.</p>"}${ways.length === 3 ? "<p><strong>You used all three ways, and nothing was lost.</strong></p>" : ""}</section>
    <div class="grid wide">
      ${card("1. Change a setting yourself", `<h3>How many people must answer before a group's results show?</h3><p class="number">${min} people</p>${row(btn("Fewer people", "way-min", min - 1), btn("More people", "way-min", min + 1))}
        <p>This protects people. If only one person on a team answers, showing that team's result shows that person's answer.</p>
        <h3>What ${min} does, with made-up teams</h3>${groupExample(min)}
        <ul><li><strong>A low number, like 2:</strong> you see more groups, but it is easier to guess who said what.</li><li><strong>A higher number, like 5:</strong> people are better hidden, but you see fewer groups.</li><li><strong>Not sure?</strong> Use 5.</li></ul>${quiet(`PACT never goes below ${PRIVACY_FLOOR}.`)}
        ${blank || has(kit, "ratings") ? `<h3>What do the ratings mean?</h3>${text("ratings", "Write one per line, lowest first", (t.scales[0].options || []).map(o => o.label).join("\n"), "way-ratings", "", { long: true, hint: "Never\nSometimes\nAlways" })}` : ""}`)}
      ${card("2. Ask an AI helper", `<p>${status("watch", "Pretend for now.")} No AI runs in this demo. These requests and replies were written in advance.</p>
        <p><strong>In the finished PACT,</strong> you would type what you want in your own words. An AI you choose would write a suggestion. Nothing changes until you say yes.</p>
        <h3>Pick a request to see what happens</h3><div class="options">${h.requests.map(r => btn(`"${esc(r.ask)}"`, "way-ask", r.id, { on: u.ask === r.id, cls: "full" })).join("")}</div>
        ${asked ? `<h3>The helper's reply</h3><blockquote>${esc(asked.text)}</blockquote><p><strong>If you say yes:</strong> ${esc(asked.does)}</p>${!asked.setting ? "" : added ? `<p>${status("good", "Done. It is in your list of changes.")}</p>${asked.setting === "intro" ? row(btn("Take it out", "way-helper", "undo")) : ""}` : row(btn("Yes, do it", "way-helper", "yes", { main: true }), btn("No thanks", "way-ask", ""))}` : ""}
        <h3>What it can never do</h3>${list(["Change a score or anyone's answers", "Show a hidden group", "Send anything to anyone"])}${quiet("AI is optional. Everything in PACT works without it.")}`)}
      ${card("3. Edit the project's file", `<p>${status("none", "For developers. You can skip this.")}</p><p>Your whole project is saved as one text file. A developer can open it on GitHub, a website for sharing files like this, and change it there.</p><p>A mistake in the file could break your project, so PACT checks every edit first. Try both kinds:</p>
        <h3>An edit with no mistakes</h3><p>${esc(f.good)}</p>${row(btn("Try the correct edit", "way-file", "good"))}
        <h3>An edit with mistakes</h3><p>${esc(f.bad)}</p>${row(btn("Try the broken edit", "way-file", "bad"))}
        ${u.file === "good" ? `<p>${status("good", "Accepted.")} PACT found no mistakes, so the change was made. Every report now ends with: "${esc(f.text)}"</p>` : u.file === "bad" ? `<p>${status("bad", "Refused.")} Your project is exactly as it was. PACT found ${count(u.problems.length, "mistake")}:</p>${list(u.problems.map(esc))}` : ""}
        <details><summary>See the file itself</summary><pre tabindex="0">${esc(JSON.stringify(t, null, 2))}</pre></details>`)}</div>`;
}

// ---------- An add-on, and the approval it needs ----------

export function addonView(ctx) {
  const { kit, common: { addon: a } } = ctx, on = (kit.template.modules || []).some(m => m.id === a.id), u = kit.ui, max = Math.max(...a.bars.map(b => b[1]));
  return `<p class="lead">PACT starts with tested building blocks. When one is missing, a coding helper can propose an add-on. It waits here for your yes.</p>
    <section class="card chosen"><h2>${esc(a.name)}, version ${esc(a.version)}</h2><p>${esc(a.does)}</p><p>${on ? status("good", "Installed") : u.addon === "no" ? status("none", "Declined. Nothing was installed.") : status("watch", "Waiting for your approval")}</p>
      ${on ? row(btn("Remove it", "addon", "remove")) : row(btn("Approve and install", "addon", "yes", { main: true }), btn("Decline", "addon", "no"))}</section>
    <div class="grid wide">${card("What it needs", list(a.needs.map(esc)))}${card("What it may do", list(a.may.map(esc)))}${card("What it can never do", list(a.mayNot.map(esc)))}${card("Its tests", `<ul class="plain">${a.tests.map(x => `<li>${status("good", "Passed")} ${esc(x)}</li>`).join("")}</ul>${quiet("Example results. No add-on code exists yet.")}`)}${card("How to undo it", `<p>${esc(a.undo)}</p>`)}
      ${on ? card(`Preview: ${esc(a.name.toLowerCase())}`, a.bars.map(([l, n]) => `<div class="barline"><span>${esc(l)}</span><span class="track" aria-hidden="true"><i style="width:${(100 * n) / max}%"></i></span><strong>${n}</strong></div>`).join("") + quiet("Made-up numbers.")) : ""}</div>`;
}

export const buildActs = {
  "survey-pick"(ctx, arg) { const [id, v] = arg.split(":"), u = surveyState(ctx.kit), s = ctx.kit.demo.survey.suggestions.find(x => x.id === id); u.picks[id] = v; note(u, `${v === "yes" ? "Accepted" : "Rejected"}: ${s.setting}`); },
  "survey-undo"(ctx, id) { const u = surveyState(ctx.kit); delete u.picks[id]; delete u.values[id]; note(u, `Undid: ${ctx.kit.demo.survey.suggestions.find(x => x.id === id).setting}`); },
  "survey-answer"(ctx, arg) { const at = arg.indexOf(":"), id = arg.slice(0, at), v = arg.slice(at + 1), u = surveyState(ctx.kit); u.answers[id] = v; note(u, `Answered: ${v}`); },
  "survey-done"(ctx) { const u = surveyState(ctx.kit); u.finished = Date.now() - u.began; return "top"; },
  "survey-again"(ctx) { ctx.kit.ui.survey = null; return "top"; },
  preview(ctx, key) { ctx.kit.ui.form = key; const f = formsOf(ctx.kit).find(x => x.key === key); if (f.perspective) ctx.state.role = f.role; ctx.open("collect", "forms"); return "top"; },
  "way-min"(ctx, n) { n = Number(n); if (n >= PRIVACY_FLOOR && n <= 50) applyChange(ctx.kit, { way: "wizard", setting: "minGroup", value: n, label: `Groups show once ${n} people answer` }); },
  "way-ask"(ctx, id) { ctx.kit.ui.ways.ask = id === ctx.kit.ui.ways.ask ? null : id || null; },
  "way-helper"(ctx, v) {
    const { kit } = ctx, r = ctx.common.helper.requests.find(x => x.id === kit.ui.ways.ask), more = Math.min(50, groupMinimum(kit.template) + 1);
    if (r.setting === "intro") applyChange(kit, { way: "helper", request: r.id, setting: "intro", value: v === "yes" ? r.text : "", undo: v !== "yes", label: "A welcome note starts every form" });
    if (r.setting === "minGroup") applyChange(kit, { way: "helper", request: r.id, setting: "minGroup", value: more, label: `Groups show once ${more} people answer` });
  },
  "way-file"(ctx, v) {
    const f = ctx.common.file, edited = copyOf(ctx.kit.template), u = ctx.kit.ui.ways;
    if (v === "bad") { edited.mySettings = { color: "red" }; edited.rules = [...(edited.rules || []), { id: "new-rule", kind: "magic" }]; } else edited.identity.disclaimer = f.text;
    u.file = v; u.problems = validateTemplate(edited);
    if (!u.problems.length) applyChange(ctx.kit, { way: "file", setting: "disclaimer", value: f.text, label: "A note ends every report" });
  },
  addon(ctx, v) { const a = ctx.common.addon; ctx.kit.ui.addon = v; if (v !== "no") applyChange(ctx.kit, { way: "wizard", setting: "addon", id: a.id, value: v === "yes" ? a.version : "", undo: v !== "yes", label: `Add-on installed: ${a.name}` }); },
};
export const buildInputs = {
  "survey-said"(ctx, key, v) { surveyState(ctx.kit)[key] = v; },
  "survey-fix"(ctx, id, v) { if (!v) return; const u = surveyState(ctx.kit), s = ctx.kit.demo.survey.suggestions.find(x => x.id === id); u.values[id] = v; u.picks[id] = v === s.value ? "yes" : "fixed"; note(u, `Corrected ${s.setting}: ${v}`); return "draw"; },
  "way-ratings"(ctx, _, v) { const lines = v.split("\n").map(x => x.trim()).filter(Boolean); applyChange(ctx.kit, { way: "wizard", setting: "ratings", value: lines.map((label, i) => ({ value: String(i + 1), label })), label: `Ratings: ${lines.join(", ") || "none"}` }); },
};

// Build: start from a survey you have, edit one project three ways, and approve an add-on.
import { validateTemplate, groupMinimum, PRIVACY_FLOOR } from "./logic.js";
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
    <section class="card chosen"><p class="number">${left ? `${left} left to decide` : "✓ All decided"}</p>${left ? "<p>Work through the middle and last columns.</p>" : row(btn("Finish and see the summary", "survey-done", "", { main: true }))}</section>
    <div class="three"><section class="card"><h2>1. Your wording</h2>${quiet(`${d.items.length} of ${t.items.length} questions shown. The rest match the same pattern.`)}${d.items.map(id => `<h3>${esc(`${id} ${item(id).title}`)}</h3><p>${esc(item(id).text)}</p><details><summary>Your ratings</summary>${list(Object.entries(item(id).anchors).reverse().map(([v, x]) => `<strong>${esc(v)}</strong> ${esc(x)}`))}</details>`).join("")}</section>
      <section class="card"><h2>2. PACT suggests</h2>${quiet("Written in advance for this demo. No AI ran.")}${d.suggestions.map(s => `<div class="block"><h3>${s.item ? `${esc(s.item)}. ` : ""}${esc(s.setting)}</h3><p><strong>${esc(value(s))}</strong></p><p>${esc(s.why)} ${status(s.sure === "A guess" ? "watch" : "good", esc(s.sure))}</p>${s.warn ? `<p>${status("watch", esc(s.warn))}</p>` : ""}
        ${u.picks[s.id] ? `<p>${status(u.picks[s.id] === "no" ? "none" : "good", said[u.picks[s.id]])}</p>${row(btn("Undo", "survey-undo", s.id))}`
        : `${s.pick === "sections" ? pickList(`fix-${s.id}`, "Wrong? Choose the right one", [["", "Keep the suggestion"], ...t.sections.map(x => [x.name, x.name])], "", "survey-fix", s.id) : ""}${row(btn("Accept", "survey-pick", `${s.id}:yes`, { main: true }), btn("Reject", "survey-pick", `${s.id}:no`))}`}</div>`).join("")}</section>
      <section class="card"><h2>3. PACT needs to ask</h2>${quiet("Your forms don't answer these.")}${d.questions.map(q => `<div class="block"><h3>${esc(q.ask)}</h3><div class="options">${q.options.map(o => btn(esc(o), "survey-answer", `${q.id}:${o}`, { on: u.answers[q.id] === o, cls: "full" })).join("")}</div></div>`).join("")}${again && u.answers[again.id] === again.options[again.followUp] ? `<p class="note">${esc(d.second)}</p>` : ""}</section></div>`;
}

// ---------- One project, three ways ----------

// Every change is kept as its own record, whichever way it was made, and applied on top of the project.
const WAYS = { wizard: "The wizard", helper: "The AI helper", file: "GitHub" };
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

export function waysView(ctx) {
  const { kit, common } = ctx, t = kit.template, u = (kit.ui.ways ||= { problems: null }), min = groupMinimum(t), h = common.helper, f = common.file, intro = (t.content || []).find(c => c.type === "intro")?.text;
  const done = Object.keys(WAYS).filter(w => (kit.changes || []).some(c => c.way === w)), blank = (t.scales || []).length === 1 && !t.scales[0].options.length;
  const checks = [["wizard", "Smallest group shown", `${min} people`, has(kit, "minGroup") && t.privacy?.minGroup === has(kit, "minGroup").value], ["helper", h.setting, intro || "", intro && has(kit, "intro")?.value === intro], ["file", f.setting, t.identity.disclaimer, has(kit, "disclaimer")?.value === t.identity.disclaimer && has(kit, "disclaimer")]];
  return `<p class="lead">Use whichever way suits you. All three change the same project, and nothing gets lost.</p>
    <section class="card chosen"><h2>${done.length === 3 ? "✓ All three changes are still here" : `${done.length} of 3 ways tried`}</h2><ul class="results">${checks.map(([w, label, v, kept]) => `<li>${kept ? status("good", "Kept") : status("none", "Not changed yet")} ${WAYS[w]}: ${esc(label)}${kept ? `, "${esc(v)}"` : ""}</li>`).join("")}</ul></section>
    <div class="grid wide">
      ${card("1. The wizard", `<p>Click to change a setting.</p><h3>Smallest group shown</h3><p class="number">${min}</p>${row(btn("One fewer", "way-min", min - 1), btn("One more", "way-min", min + 1))}${quiet(`PACT never goes below ${PRIVACY_FLOOR}. Results and reports use this number right away.`)}
        ${blank || has(kit, "ratings") ? `<h3>What the ratings mean</h3>${text("ratings", "One per line, lowest first", (t.scales[0].options || []).map(o => o.label).join("\n"), "way-ratings", "", { long: true, hint: "Never\nSometimes\nAlways" })}` : ""}`)}
      ${card("2. The AI helper", `${quiet("Written in advance. No AI runs.")}<p><strong>You:</strong> ${esc(h.ask)}</p><p><strong>Helper:</strong> I can add this ${esc(h.setting.toLowerCase())}. ${esc(h.why)}</p><blockquote>${esc(h.text)}</blockquote>${has(kit, "intro") ? `<p>${status("good", "Added. It shows at the start of every form.")}</p>${row(btn("Take it out", "way-helper", "no"))}` : row(btn("Add it", "way-helper", "yes", { main: true }), btn("No thanks", "way-helper", "skip"))}${u.skipped && !has(kit, "intro") ? "<p>Nothing changed.</p>" : ""}`)}
      ${card("3. GitHub", `<p>A developer edits the project's file. PACT checks it before using it.</p>${row(btn("Make a good edit", "way-file", "good", { main: true }), btn("Make an edit that breaks the rules", "way-file", "bad"))}
        ${u.problems ? (u.problems.length ? `<p>${status("bad", "Refused. Your project didn't change.")}</p>${list(u.problems.map(esc))}` : `<p>${status("good", "Checked and accepted")}</p><p>${esc(f.setting)}: "${esc(f.text)}"</p>`) : ""}<details><summary>See the file</summary><pre tabindex="0">${esc(JSON.stringify(t, null, 2))}</pre></details>`)}</div>
    ${card("Every change, and how it was made", (kit.changes || []).length ? `<ul class="results">${kit.changes.map(c => `<li><strong>${WAYS[c.way]}</strong>: ${esc(c.label)}</li>`).join("")}</ul>` : quiet("No changes yet."))}`;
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
  "way-min"(ctx, n) { n = Number(n); if (n >= PRIVACY_FLOOR && n <= 50) applyChange(ctx.kit, { way: "wizard", setting: "minGroup", value: n, label: `Smallest group shown is ${n}` }); },
  "way-helper"(ctx, v) { const h = ctx.common.helper; ctx.kit.ui.ways.skipped = v === "skip"; if (v !== "skip") applyChange(ctx.kit, { way: "helper", setting: "intro", value: v === "yes" ? h.text : "", undo: v !== "yes", label: `${h.setting} added` }); },
  "way-file"(ctx, v) {
    const f = ctx.common.file, edited = copyOf(ctx.kit.template);
    if (v === "bad") { edited.mySettings = { color: "red" }; edited.rules = [...(edited.rules || []), { id: "new-rule", kind: "magic" }]; } else edited.identity.disclaimer = f.text;
    ctx.kit.ui.ways.problems = validateTemplate(edited);
    if (!ctx.kit.ui.ways.problems.length) applyChange(ctx.kit, { way: "file", setting: "disclaimer", value: f.text, label: `${f.setting} added` });
  },
  addon(ctx, v) { const a = ctx.common.addon; ctx.kit.ui.addon = v; if (v !== "no") applyChange(ctx.kit, { way: "wizard", setting: "addon", id: a.id, value: v === "yes" ? a.version : "", undo: v !== "yes", label: `Add-on installed: ${a.name}` }); },
};
export const buildInputs = {
  "survey-said"(ctx, key, v) { surveyState(ctx.kit)[key] = v; },
  "survey-fix"(ctx, id, v) { if (!v) return; const u = surveyState(ctx.kit), s = ctx.kit.demo.survey.suggestions.find(x => x.id === id); u.values[id] = v; u.picks[id] = v === s.value ? "yes" : "fixed"; note(u, `Corrected ${s.setting}: ${v}`); return "draw"; },
  "way-ratings"(ctx, _, v) { const lines = v.split("\n").map(x => x.trim()).filter(Boolean); applyChange(ctx.kit, { way: "wizard", setting: "ratings", value: lines.map((label, i) => ({ value: String(i + 1), label })), label: `Ratings: ${lines.join(", ") || "none"}` }); },
};

// Act: one plan from four sources, and an honest look at whether it worked.
import { decideSuggestion, judge, canClaimChange, sampleChange, scoreOne, officialOf } from "./logic.js";
import { answersIn, unitPick, unitNow } from "./units.js";
import { esc, list, count, card, quiet, btn, row, text, pickList, status, whenText, copyOf } from "./ui.js";

const SOURCE = { import: "From your imported file", library: "From the ready-made list", own: "Written by you", agent: "Drafted by AI, accepted by you" };
export const hasPlan = kit => Boolean(kit.template.actions || kit.demo?.plan || (kit.template.items || []).some(i => i.fix));

function planOf(kit) {
  if (kit.ui.plan) return kit.ui.plan;
  const d = kit.demo?.plan, official = kit.demo?.responses && officialOf(kit.template, answersIn(kit));
  const fixes = official ? scoreOne(kit.template, official.answers, official.stage).fixes.map(f => ({ text: f.text, from: f.id, must: f.mustHave, owner: "", when: { amount: 30, unit: "days" } })) : [];
  return (kit.ui.plan = { goal: d?.goal || "", tasks: copyOf(d?.tasks || []).map(t => ({ ...t, done: false })), library: copyOf(d?.library || fixes), ai: true, imported: false, importing: false, draft: d?.draft ? "open" : "", next: 1, preset: null, choice: "" });
}

export function planView(ctx) {
  const { kit } = ctx, p = planOf(kit), d = kit.demo?.plan, t = kit.template, presets = t.actions?.example?.presets || [], owners = t.actions?.owners || [], done = p.tasks.filter(x => x.done).length;
  if (!hasPlan(kit)) return card("No action plan", "<p>This project doesn't use one.</p>", "chosen");
  const preset = presets.find(x => x.id === p.preset), label = x => `${x.steps.join(", ")} ${x.unit}`;
  const offered = p.ai && p.tasks.find(x => x.suggestion && !x.decided);
  const task = (x, i) => `<li class="task"><div class="when">${whenText(x.when)}</div><div><strong>${esc(x.text)}</strong><p class="quiet">${x.owner ? `${esc(x.owner)}. ` : ""}${SOURCE[x.source]}${x.from ? `, question ${esc(x.from)}${x.must ? ", a must-have" : ""}` : ""}${x.edited ? ", edited with AI" : ""}</p>
      ${owners.length ? `<div class="pairs">${pickList(`who-${x.id}`, "Who owns it", [["", "Choose"], ...[...new Set([...owners, x.owner].filter(Boolean))].map(o => [o, o])], x.owner, "plan-who", x.id)}${pickList(`due-${x.id}`, "When", [...new Set([7, 14, 30, 60, 90, x.when.unit === "days" ? x.when.amount : 30])].sort((a, b) => a - b).map(n => [String(n), `In ${n} days`]), String(x.when.amount), "plan-when", x.id)}</div>` : ""}
      ${p.ai && x.suggestion && !x.decided ? `<div class="card chosen"><h3>AI suggests an edit</h3><p>"${esc(x.suggestion.text)}"</p><p>${esc(x.suggestion.why)}</p>${row(btn("Use this edit", "plan-edit", `${x.id}:accept`, { main: true }), btn("Keep mine", "plan-edit", `${x.id}:reject`))}</div>` : ""}
      ${x.decided ? `<p>${status("good", x.decided === "accept" ? "You used the edit. Your first wording is kept in the history." : "You kept your own words.")}</p>${row(btn("Undo", "plan-edit", `${x.id}:undo`))}` : ""}
      ${row(owners.length && !x.done ? btn("Started", "plan-started", x.id, { on: x.started }) : "", btn("Done", "plan-done", x.id, { on: x.done }), i ? btn(`Move up<span class="sr"> ${esc(x.text)}</span>`, "plan-up", x.id) : "", btn(`Remove<span class="sr"> ${esc(x.text)}</span>`, "plan-remove", x.id))}</div></li>`;
  const im = d?.import;
  return `${unitPick(kit)}${row(btn(p.ai ? "AI help is on" : "AI help is off", "plan-ai", "", { on: p.ai }))}${p.ai ? "" : `<p class="note">${status("good", "Everything below still works without AI.")}</p>`}
    <section class="card ${offered ? "" : "chosen"}"><h2>${esc(p.goal || (unitNow(kit) ? `The plan for ${unitNow(kit).name}` : "The plan"))}</h2><p>${p.tasks.length ? `${done} of ${count(p.tasks.length, "task")} done.` : "No tasks yet. Add one below."}</p><ol class="tasks">${p.tasks.map(task).join("")}</ol>${!p.tasks.length && p.library.length > 1 && owners.length ? row(btn(`Add the top ${Math.min(5, p.library.length)} fixes`, "plan-top", "", { main: true })) : ""}${t.actions?.note ? `<p class="quiet">${esc(t.actions.note)}</p>` : ""}</section>
    <h2 class="big">Add to the plan</h2><div class="grid wide">
      ${card("Write your own", text("own-text", "What needs to happen", p.ownText, "plan-own", "ownText") + text("own-who", "Who does it", p.ownWho, "plan-own", "ownWho") + row(btn("Add it", "plan-add-own", "", { main: true })))}
      ${p.library.length ? card("Pick a ready-made one", `<div class="options">${p.library.slice(0, 5).map((x, i) => btn(esc(x.text), "plan-library", i, { cls: "full" })).join("")}</div>`) : ""}
      ${im ? card("Bring in a file", p.imported ? `<p>${status("good", "Imported")} 1 task added. 1 repeat and 1 empty row were left out.</p>` : p.importing ? `<p>${esc(im.file)}</p><h3>How the columns match</h3>${list(im.columns.map(([a, b]) => `"${esc(a)}" goes to "${esc(b)}"`))}<h3>What was found</h3><ul class="results">${im.rows.map(r => `<li>${r.status === "new" ? status("good", "New") : r.status === "duplicate" ? status("watch", "Repeat, left out") : status("bad", "Empty, left out")} ${esc(r.text || "No task written")}</li>`).join("")}</ul>${row(btn("Add the new one", "plan-import", "yes", { main: true }), btn("Cancel", "plan-import", "no"))}` : `<p>PACT shows you what it found before anything is added.</p>${row(btn("Choose the sample file", "plan-import", "open"))}`) : ""}
      ${d?.draft && p.ai ? card("Ask AI for an idea", p.draft === "open" ? `${quiet("Written in advance. No AI runs.")}<p>"${esc(d.draft.text)}"</p><p>${esc(d.draft.why)}</p>${row(btn("Add it", "plan-draft", "yes", { main: true }), btn("No thanks", "plan-draft", "no"))}` : `<p>${p.draft === "yes" ? status("good", "Added to the plan") : "Turned down. Your plan didn't change."}</p>`) : ""}
      ${presets.length ? card("Use a ready-made schedule", `${row(...presets.map(x => btn(esc(label(x)), "plan-preset", x.id, { on: p.preset === x.id })))}${preset ? `<h3>What would change</h3>${list(p.tasks.slice(0, preset.steps.length).map((x, i) => `${esc(x.text)}: ${whenText(x.when)} becomes ${whenText({ amount: preset.steps[i], unit: preset.unit })}`))}${p.tasks.length > preset.steps.length ? quiet("Later tasks keep their own dates.") : ""}${row(btn("Use this schedule", "plan-apply", "", { main: true }), btn("Cancel", "plan-preset", p.preset))}` : ""}`) : ""}</div>`;
}

export const hasOutcome = kit => Boolean(kit.demo?.dashboard?.followUp || kit.collections.some(c => c.action));
export function outcomeView(ctx) {
  const { kit } = ctx, p = planOf(kit), f = kit.demo?.dashboard?.followUp, event = kit.collections.find(c => c.action), decide = next => card("What now?", row(...next.map(x => btn(x, "outcome", x, { on: p.choice === x }))) + (p.choice ? text("why", "Your reason, kept on file", p.why, "plan-own", "why", { long: true }) : ""));
  if (f) { const c = sampleChange(f.before, f.after), done = p.tasks.filter(x => x.done).length;
    return `<p class="lead">Three different questions. PACT never mixes them up.</p><div class="grid wide">
      ${card("1. Was the work done?", `<p class="number">${done} of ${p.tasks.length}</p><p>tasks done. Finishing the work doesn't show that it helped.</p>`)}
      ${card("2. Is the result better?", `<p class="number">${esc(f.before)}, then ${esc(f.after)}</p><p>${esc(f.measure)}. That is ${c.from}%, then ${c.to}%: up ${c.points} percentage points.</p>`, "chosen")}
      ${card("3. Did the plan cause it?", `<p class="number">${status("watch", "Not known")}</p><p>These are two small samples. They can't show a trend or a cause. The survey score measures something else, so the two aren't compared.</p>`)}</div>${decide(["Keep going", "Change the plan", "Stop"])}`; }
  const visits = kit.followUps, i = p.visit ?? -1, v = visits[i], j = judge(event.action, v), a = event.action;
  const words = { unverified: ["watch", "Outcome unverified"], met: ["good", "Target met"], missed: ["bad", "Target missed"], inconclusive: ["watch", "Not enough evidence"] }[j.target];
  return `<p class="lead">${esc(event.label)}. Follow one agreed step to its result.</p>
    ${row(btn("No new visit yet", "visit", -1, { on: i === -1 }), ...visits.map((x, n) => btn(x.of ? `Next visit: ${x.met} of ${x.of}` : "Next visit: couldn't tell", "visit", n, { on: n === i })))}
    <div class="grid wide">${card("1. Was the step done?", `<p>${j.done ? status("good", "Done") : status("none", "Not yet")}</p><p>${esc(a.agreedStep)}</p>`)}
      ${card("2. Was the target met?", `<p class="number">${status(...words)}</p><p>Target: ${esc(a.target)}</p>${v ? "" : "<p>Doing the step isn't proof. It takes a new visit to know.</p>"}`, "chosen")}
      ${card("3. Is it an improvement?", `<p>${canClaimChange(a, v) ? status("good", "It can be measured") : status("watch", "Can't be claimed")}</p><p>${esc(a.baselineNote || "")}</p>`)}</div>${j.next.length ? decide(j.next.map(x => ({ close: "Close it", adjust: "Adjust the step", continue: "Keep going" })[x])) : ""}`;
}

const add = (p, x) => p.tasks.push({ id: `n${p.next++}`, done: false, ...x });
const byId = (p, id) => p.tasks.find(x => x.id === id);
export const planActs = {
  "plan-ai"(ctx) { const p = planOf(ctx.kit); p.ai = !p.ai; },
  "plan-top"(ctx) { const p = planOf(ctx.kit); for (const x of p.library.splice(0, 5)) add(p, { ...x, source: "library" }); return "top"; },
  "plan-started"(ctx, id) { const x = byId(planOf(ctx.kit), id); x.started = !x.started; },
  "plan-done"(ctx, id) { const x = byId(planOf(ctx.kit), id); x.done = !x.done; },
  "plan-up"(ctx, id) { const t = planOf(ctx.kit).tasks, i = t.findIndex(x => x.id === id); [t[i - 1], t[i]] = [t[i], t[i - 1]]; },
  "plan-remove"(ctx, id) { const p = planOf(ctx.kit); p.tasks = p.tasks.filter(x => x.id !== id); },
  "plan-edit"(ctx, arg) {
    const [id, how] = arg.split(":"), p = planOf(ctx.kit), i = p.tasks.findIndex(x => x.id === id), x = p.tasks[i];
    p.tasks[i] = how === "undo" ? { ...x, text: x.original ?? x.text, original: undefined, edited: false, decided: "" } : { ...decideSuggestion(x, x.suggestion.text, how), decided: how, edited: how === "accept" };
  },
  "plan-add-own"(ctx) { const p = planOf(ctx.kit); if (!p.ownText?.trim()) return "own-text"; add(p, { source: "own", text: p.ownText.trim(), owner: (p.ownWho || "").trim(), when: { amount: 7, unit: "days" } }); p.ownText = p.ownWho = ""; },
  "plan-library"(ctx, i) { const p = planOf(ctx.kit), [x] = p.library.splice(Number(i), 1); add(p, { ...x, source: "library" }); },
  "plan-import"(ctx, v) { const p = planOf(ctx.kit); p.importing = v === "open"; if (v === "yes") { p.imported = true; for (const { status: s, ...x } of ctx.kit.demo.plan.import.rows) if (s === "new") add(p, { ...x, source: "import" }); } },
  "plan-draft"(ctx, v) { const p = planOf(ctx.kit); p.draft = v; const { why, ...x } = ctx.kit.demo.plan.draft; if (v === "yes") add(p, { ...x, source: "agent" }); },
  "plan-preset"(ctx, id) { const p = planOf(ctx.kit); p.preset = p.preset === id ? null : id; },
  "plan-apply"(ctx) { const p = planOf(ctx.kit), x = ctx.kit.template.actions.example.presets.find(y => y.id === p.preset); x.steps.forEach((amount, i) => { if (p.tasks[i]) p.tasks[i].when = { amount, unit: x.unit }; }); p.preset = null; },
  outcome(ctx, x) { planOf(ctx.kit).choice = x; },
  visit(ctx, n) { const p = planOf(ctx.kit); p.visit = Number(n); p.choice = ""; },
};
export const planInputs = { "plan-who"(ctx, id, v) { byId(planOf(ctx.kit), id).owner = v; return "draw"; }, "plan-when"(ctx, id, v) { byId(planOf(ctx.kit), id).when = { amount: Number(v), unit: "days" }; return "draw"; }, "plan-own"(ctx, key, v) { planOf(ctx.kit)[key] = v; } };

// Collect: the forms. One question at a time, built for a phone, keyboard and screen reader.
import { questionsFor, scaleOf, needsFor } from "./logic.js";
import { esc, list, count, card, quiet, upper, btn, row, text, pickList, status } from "./ui.js";

// Which forms a project has comes from its template: one per perspective, one per role, or one for everybody.
export function formsOf(kit) {
  const t = kit.template, org = t.organization || {};
  if (org.perspectives?.length) return org.perspectives.map(p => ({ key: p.id, perspective: p.id, role: p.role, label: (t.forms || []).find(f => f.id === p.form)?.title || p.label, prompt: p.evidencePrompt, direction: p.direction, summary: (t.forms || []).find(f => f.id === p.form)?.summaryFields || [] }));
  if (org.roles?.length) return org.roles.map(r => ({ key: r.id, role: r.id, label: r.label, names: r.givesName, summary: [] }));
  return [{ key: "all", role: "respondent", label: "The form", summary: [] }];
}
const labelOf = (kit, key) => formsOf(kit).find(f => f.key === key)?.label;
const saved = (kit, key) => (kit.forms ||= {})[key];
const sent = (kit, key) => saved(kit, key)?.state === "sent";
export const noteOf = kit => (kit.template.content || []).find(c => c.type === "intro")?.text;

function begin(kit, form) {
  const t = kit.template, first = t.collection?.scopeSetBy;
  kit.forms ||= {};
  return kit.forms[form.key] ||= { state: "draft", at: -1, answers: {}, notes: {}, requests: {}, summary: {}, stage: t.stages?.at(-1).id,
    scope: t.collection?.scopes ? (first && first !== form.key ? kit.forms[first]?.scope : t.collection.scopes[0].id) : undefined };
}
const questions = (kit, form, f) => questionsFor(kit.template, { stage: f.stage, scope: f.scope, perspective: form.perspective });
const needOf = (kit, form, f, item) => needsFor(kit.template, item, form.perspective, f.answers[item.id] ?? null)[0];
const notesMissing = (kit, form, f) => questions(kit, form, f).filter(i => needOf(kit, form, f, i)?.required && !f.notes[i.id]?.trim());

// Made-up answers, where the example has some, so nobody has to fill in a long form to see what follows.
function demoFor(kit, form) {
  const worked = kit.collections.find(c => c.id === kit.demo?.worked)?.submissions.find(s => s.perspective === form.perspective);
  return worked || (form.perspective ? null : kit.demo?.responses?.find(r => r.role === form.role)) || null;
}

export function collectHome(ctx) {
  const { kit, state } = ctx, t = kit.template, forms = formsOf(kit), two = Boolean(t.organization?.perspectives), order = t.collection?.sequence || [];
  if (!(t.items || []).length) return card("No questions yet", `<p>This project's questions get written in the setup interview, so there is no form to fill in.</p>`, "chosen");
  const cards = forms.map(f => {
    const mine = state.role === "owner" || state.role === f.role, s = saved(kit, f.key), before = order.slice(0, order.indexOf(f.key)).find(k => !sent(kit, k));
    const open = !before, asWho = two && !mine ? ` as the ${esc((t.organization.roles.find(r => r.id === f.role)?.label || f.label).toLowerCase())}` : "";
    return `<section class="card"><h2>${esc(f.label)}</h2>
      <p>${!s ? status("none", "Not started") : s.state === "sent" ? status("good", "Sent") : status("watch", `Draft, ${count(Object.keys(s.answers).length, "answer")} so far`)}</p>
      ${two && !mine && s?.state === "sent" ? `<p>${kit.live?.released ? "Released. Open it in Discover." : "Hidden from you until it is released."}</p>` : ""}
      ${before ? `<p>Opens after this is sent: ${esc(labelOf(kit, before))}.</p>` : ""}
      ${open && s?.state !== "sent" ? row(btn(`${s ? "Continue" : "Start"}${asWho}`, "form-open", f.key, { main: true }), s ? btn("Clear this draft", "form-clear", f.key) : "") : ""}
      ${s?.state === "sent" ? row(two ? "" : btn("Answer again as someone else", "form-clear", f.key)) : ""}</section>`;
  });
  const all = two && forms.every(f => sent(kit, f.key));
  return `${two ? `<p class="note"><strong>Each side answers alone.</strong> Try it: fill in the first form, then the second. ${order.length ? "The first one has to be sent before the second one opens." : ""} In this demo, starting a form also switches who you are viewing as.</p>` : ""}
    ${t.privacy?.anonymous ? `<p class="note"><strong>No names.</strong> PACT doesn't ask who you are, and never matches your answers from one round to the next.</p>` : ""}
    ${all ? card("Both forms are in", `<p>The two sides can now be compared.</p><p><a class="button main" href="${ctx.link("discover", "compare")}">See them side by side</a></p>`, "chosen") : ""}
    <div class="grid wide">${cards.join("")}</div>`;
}

export function formScreen(ctx) {
  const { kit } = ctx, t = kit.template, form = formsOf(kit).find(f => f.key === kit.ui.form), f = begin(kit, form), qs = questions(kit, form, f);
  const back = btn("Leave and keep the draft", "form-leave");
  if (f.state === "sent") return `<div class="phone"><h1 tabindex="-1">Sent. Thank you.</h1>${card("", `<p>${status("good", "Delivered (simulated)")}</p><p>${form.perspective ? "The other side can't see your answers until they are released." : t.privacy?.anonymous ? "Your answers were added to the group with no name." : "Your answers were added to the results."}</p>${t.privacy?.notesStayOnDevice ? "<p>Your private notes stayed on this device.</p>" : ""}`, "chosen")}
    ${row(btn("Back to the forms", "form-leave", "", { main: true }))}</div>`;

  if (f.at < 0) { // the start page
    const first = t.collection?.scopeSetBy, scopes = t.collection?.scopes;
    return `<div class="phone">${quiet(esc(form.label))}<h1 tabindex="-1">Before you start</h1>
      ${noteOf(kit) ? `<p>${esc(noteOf(kit))}</p>` : ""}${form.direction ? `<p>${esc(form.direction)}</p>` : ""}
      ${card("What to know", list([`${count(qs.length, "question")}.`, form.perspective ? "The other side can't see your answers until they are released." : t.privacy?.anonymous ? "Nobody will know which answers are yours." : form.names === false ? "You give your role, not your name." : form.names ? "Your name goes with your answers." : "You can stop and come back.", "Your draft stays here until you send it."]))}
      ${t.stages ? pickList("stage", "Where is this place today?", t.stages.map(s => [s.id, s.label]), f.stage, "form-stage") + `<p id="stage-note" class="quiet">This stage has ${count(qs.length, "question")}.</p>` : ""}
      ${scopes ? (first === form.key ? pickList("scope", "What are you rating?", scopes.map(s => [s.id, s.label]), f.scope, "form-scope") + quiet("The other person will see this choice, so you both rate the same thing.")
        : card("What you are rating", `<p><strong>${esc(scopes.find(s => s.id === f.scope)?.label)}</strong></p><p>Chosen on the first form, so you both rate the same thing. ${count((t.items || []).length - qs.length, "question is", "questions are")} left out.</p>`)) : ""}
      ${row(btn("Begin", "form-go", 0, { main: true }), demoFor(kit, form) ? btn("Fill in made-up answers", "form-demo") : "", back)}</div>`;
  }

  if (f.at >= qs.length) { // check and send
    const blank = qs.filter(i => !(i.id in f.answers) || f.answers[i.id] === ""), notes = notesMissing(kit, form, f);
    const jump = i => `<li>${btn(esc(`${i.id} ${i.title || i.text}`), "form-go", qs.indexOf(i), { cls: "full" })}</li>`;
    return `<div class="phone">${quiet(esc(form.label))}<h1 tabindex="-1">Check and send</h1>
      ${notes.length ? card(`${status("watch", count(notes.length, "note"))} needed first`, `<p>These ratings need a short note. Tap one to add it.</p><ul class="plain">${notes.map(jump).join("")}</ul>`, "chosen") : card(status("good", "Ready to send"), "<p>After you send, your answers are locked.</p>", "chosen")}
      ${blank.length ? card(`${count(blank.length, "question")} not answered`, `<p>You can still send. ${t.privacy?.anonymous ? "" : "They are recorded as unanswered, never as a low score."}</p><ul class="plain">${blank.map(jump).join("")}</ul>`) : ""}
      ${form.summary.length ? `<details class="card"><summary><span class="title">Wrap-up, optional</span></summary>${form.summary.map((s, i) => text(`sum-${i}`, esc(s), f.summary[s], "form-summary", s, { long: true })).join("")}</details>` : ""}
      ${row(notes.length ? "" : btn("Send", "form-send", "", { main: true }), btn("Back to the questions", "form-go", qs.length - 1), back)}</div>`;
  }

  const item = qs[f.at], scale = scaleOf(t, item), value = f.answers[item.id], need = needOf(kit, form, f, item), ask = t.collection?.supportRequests;
  const wantsNote = form.perspective && (t.rules || []).some(r => r.kind === "require");
  const field = !scale || !scale.options.length
    ? `${scale || (t.scales?.length && !item.type) ? quiet("The answer choices for this question aren't written yet, so this takes free text for now.") : ""}${text("answer", "Your answer", value, "form-text", item.id, { long: true })}`
    : `<fieldset><legend>${item.optional ? "Your answer (optional)" : "Your answer"}</legend>${scale.options.map(o => { const on = o.value === value, meaning = item.anchors?.[o.value] || o.meaning;
      return `<label class="choice ${on ? "picked" : ""}"><input type="radio" name="answer" value="${esc(o.value)}" ${on ? "checked" : ""} data-in="form-answer" data-arg="${esc(item.id)}"><span>${item.anchors ? `<b>${o.missing ? "–" : esc(o.value)}</b> ` : ""}${esc(o.label)}${meaning && (on || !item.anchors) ? `<small>${esc(meaning)}</small>` : ""}</span></label>`; }).join("")}</fieldset>`;
  const request = f.requests[item.id];
  return `<div class="phone"><div class="meter" aria-hidden="true"><i class="fill" style="--done:${(100 * (f.at + 1)) / qs.length}%"></i></div>
    ${quiet(`${esc(form.label)}: question ${f.at + 1} of ${qs.length}`)}
    <h1 tabindex="-1" class="ask">${esc(item.title || item.text)}</h1>${item.title ? `<p>${esc(item.text)}</p>` : ""}${item.critical ? `<p>${status("watch", "Critical. It is always reviewed.")}</p>` : ""}
    ${field}
    ${wantsNote ? text("note", `${esc(form.prompt || "Note")} ${need ? (need.required ? `(needed${need.need === "justification" ? ": say why" : ""})` : "(optional)") : ""}`, f.notes[item.id], "form-note", item.id, { long: true }) : ""}
    ${t.privacy?.notesStayOnDevice ? text("note", "Private note. It stays on this device and is never sent.", f.notes[item.id], "form-note", item.id, { long: true }) : ""}
    ${ask?.enabled && ask.from.includes(form.key) ? `<details class="card" ${request ? "open" : ""}><summary><span class="title">Ask for help with this</span></summary>
      ${pickList("req-type", "What kind of help?", [["", "No request"], ...ask.types.map(x => [x, upper(x)])], request?.type || "", "form-request-type", item.id)}
      ${request ? text("req-text", "What do you need, and why?", request.issue, "form-request", item.id, { long: true }) + `<p>${status("watch", "It is sent with your form, and gets its own status.")}</p>` : ""}</details>` : ""}
    ${row(btn("Back", "form-go", f.at - 1), btn(f.at + 1 < qs.length ? "Next" : "Check and send", "form-go", f.at + 1, { main: true }))}
    ${row(btn("Skip to the end", "form-go", qs.length), back)}</div>`;
}

const current = ({ kit }) => { const form = formsOf(kit).find(x => x.key === kit.ui.form); return { form, f: begin(kit, form) }; };
export const collectActs = {
  "form-open"(ctx, key) { const form = formsOf(ctx.kit).find(f => f.key === key); if (form.perspective) ctx.state.role = form.role; begin(ctx.kit, form); ctx.kit.ui.form = key; return "top"; },
  "form-leave"(ctx) { ctx.kit.ui.form = null; return "top"; },
  "form-clear"(ctx, key) { delete ctx.kit.forms[key]; },
  "form-go"(ctx, at) { current(ctx).f.at = Number(at); return "top"; },
  "form-demo"(ctx) {
    const { form, f } = current(ctx), demo = demoFor(ctx.kit, form), qs = questions(ctx.kit, form, f);
    for (const q of qs) if (demo.answers[q.id] !== undefined) {
      f.answers[q.id] = demo.answers[q.id];
      const need = needOf(ctx.kit, form, f, q);
      if (need?.required) f.notes[q.id] ||= demo.evidence?.[q.id] || "Made-up note for this demo.";
    }
    for (const r of demo.supportRequests || []) if (qs.some(q => q.id === r.item)) f.requests[r.item] = { ...r };
    f.at = qs.length; return "top";
  },
  "form-send"(ctx) {
    const { form, f } = current(ctx), { kit } = ctx, asked = new Set(questions(kit, form, f).map(q => q.id));
    if (notesMissing(kit, form, f).length) return;
    const keep = o => Object.fromEntries(Object.entries(o).filter(([id, v]) => asked.has(id) && v !== ""));
    f.state = "sent";
    if (form.perspective) {
      kit.live ||= { id: "live", label: "Your own try", subject: "Your own try", submissions: [], released: false };
      if (f.scope) kit.live.scope = f.scope;
      kit.live.submissions.push({ perspective: form.perspective, state: "submitted", answers: keep(f.answers), evidence: keep(f.notes), summary: f.summary,
        supportRequests: Object.entries(f.requests).filter(([id]) => asked.has(id)).map(([item, r]) => ({ ...r, item, status: "received" })) });
    } else (kit.sentIn ||= []).push({ role: form.role, stage: f.stage, date: new Date().toLocaleDateString("en-CA"), answers: keep(f.answers) }); // private notes are not copied
    return "top";
  },
};
export const collectInputs = {
  "form-stage"(ctx, _, v) { current(ctx).f.stage = v; return "draw"; },
  "form-scope"(ctx, _, v) { current(ctx).f.scope = v; return "draw"; },
  "form-answer"(ctx, id, v) { current(ctx).f.answers[id] = v; return "draw"; },
  "form-text"(ctx, id, v) { current(ctx).f.answers[id] = v; },
  "form-note"(ctx, id, v) { current(ctx).f.notes[id] = v; },
  "form-summary"(ctx, id, v) { current(ctx).f.summary[id] = v; },
  "form-request-type"(ctx, id, v) { const { f } = current(ctx); if (v) f.requests[id] = { ...f.requests[id], type: v }; else delete f.requests[id]; return "draw"; },
  "form-request"(ctx, id, v) { current(ctx).f.requests[id].issue = v; },
};

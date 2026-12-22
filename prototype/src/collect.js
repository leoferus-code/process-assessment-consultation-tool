// Collect: the forms. One question at a time, built for a phone, keyboard and screen reader.
import { questionsFor, scaleOf, needsFor, canOpen } from "./logic.js";
import { contentOf, unitsOf, unitNow, unitPick, answersIn, ownResult } from "./units.js";
import { esc, list, count, card, quiet, upper, btn, row, text, pickList, status, dateIn, isDate, niceDate, toneOf, TONE_WORDS, copyOf } from "./ui.js";

// Which forms a project has comes from its template: one per perspective, one per role, or one for everybody.
export function formsOf(kit) {
  const t = kit.template, org = t.organization || {};
  if (org.perspectives?.length) return org.perspectives.map(p => ({ key: p.id, perspective: p.id, role: p.role, label: (t.forms || []).find(f => f.id === p.form)?.title || p.label, prompt: p.evidencePrompt, direction: p.direction, summary: (t.forms || []).find(f => f.id === p.form)?.summaryFields || [] }));
  if (org.roles?.length) return org.roles.map(r => ({ key: r.id, role: r.id, label: r.label, names: r.givesName, summary: [] }));
  return [{ key: "all", role: "respondent", label: "The form", summary: [] }];
}
const labelOf = (kit, key) => formsOf(kit).find(f => f.key === key)?.label;
export const noteOf = kit => (kit.template.content || []).find(c => c.type === "intro")?.text;

// ---------- Whose form is it? A named person's session, or a new blank one ----------

const isSent = s => ["submitted", "locked", "released"].includes(s?.state);
export const personOf = kit => (kit.demo?.people && kit.collections.find(c => c.id === kit.ui.person && c.name)) || null;
export const sessionOf = kit => personOf(kit) || (kit.live ||= { id: "live", subject: "Your own try", submissions: [], released: false });
const slot = (kit, key) => `${personOf(kit)?.id || "live"}/${key}`;

// The form as it stands: what someone typed, or what this person's session already holds.
function saved(kit, key) {
  const all = (kit.forms ||= {}), at = slot(kit, key), s = personOf(kit)?.submissions.find(x => x.perspective === key);
  if (!all[at] && s && s.state !== "not started") all[at] = { state: isSent(s) ? "sent" : "draft", at: -1, answers: { ...s.answers }, notes: { ...s.evidence }, requests: Object.fromEntries((s.supportRequests || []).map(q => [q.item, q])), summary: { ...s.summary }, scope: personOf(kit).scope };
  return all[at];
}
const sent = (kit, key) => saved(kit, key)?.state === "sent";
function begin(kit, form) {
  const t = kit.template, first = t.collection?.scopeSetBy, before = saved(kit, form.key);
  return before || (kit.forms[slot(kit, form.key)] = { state: "draft", at: -1, answers: {}, notes: {}, requests: {}, summary: {}, stage: t.stages?.at(-1).id,
    scope: t.collection?.scopes ? personOf(kit)?.scope || (first && first !== form.key ? saved(kit, first)?.scope : t.collection.scopes[0].id) : undefined });
}
// A named person's session is kept in step with the form, so the overview always shows where things stand.
function keepInStep(kit) {
  const c = personOf(kit);
  if (c) for (const form of formsOf(kit)) {
    const f = kit.forms?.[slot(kit, form.key)];
    if (!f) continue;
    const keep = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "")), old = c.submissions.find(s => s.perspective === form.perspective) || {};
    Object.assign(old, { perspective: form.perspective, state: f.state === "sent" ? "submitted" : "draft", answers: keep(f.answers), evidence: keep(f.notes), summary: f.summary, supportRequests: Object.entries(f.requests).map(([item, q]) => ({ ...q, item, status: q.status || "received" })) });
    if (!c.submissions.includes(old)) c.submissions.push(old);
  }
}
const mayRead = (kit, role, form) => { const c = sessionOf(kit); return role === "owner" || role === form.role || canOpen(kit.template, c, { role, as: "form" }, form.perspective) || canOpen(kit.template, c, { role, as: "review" }, form.perspective); };

const questions = (kit, form, f) => questionsFor(kit.template, { stage: f.stage, scope: f.scope, perspective: form.perspective });
const needOf = (kit, form, f, item) => needsFor(kit.template, item, form.perspective, f.answers[item.id] ?? null)[0];
// After a form is reopened, only changed answers need a note.
const notesMissing = (kit, form, f) => questions(kit, form, f).filter(i => (!f.before || f.before[i.id] !== f.answers[i.id]) && needOf(kit, form, f, i)?.required && !f.notes[i.id]?.trim());

// Made-up answers, where the example has some, so nobody has to fill in a long form to see what follows.
function demoFor(kit, form) {
  const worked = kit.collections.find(c => c.id === kit.demo?.worked)?.submissions.find(s => s.perspective === form.perspective);
  return worked || (form.perspective ? null : answersIn(kit).find(r => r.role === form.role) || kit.demo?.responses?.find(r => r.role === form.role)) || null;
}

// ---------- Session details and asking for a form ----------

const fieldValue = (c, x) => (x.group ? c.groups?.[x.id] : c[x.id]) || "";
const ownOf = (kit, role) => kit.demo?.views?.roles.find(x => x.role === role)?.own;
export function sessionCard(kit, edit) {
  const c = sessionOf(kit), fields = kit.demo?.session;
  if (!fields) return "";
  return edit ? card("Session details", fields.map(x => (x.type === "date" ? dateIn(`s-${x.id}`, esc(x.label), fieldValue(c, x), "session", x.id) : text(`s-${x.id}`, esc(x.label), fieldValue(c, x), "session", x.id))).join("") + row(btn("Done", "session-edit", "", { main: true })))
    : card("Session details", `<dl class="facts">${fields.map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.type === "date" ? niceDate(fieldValue(c, x)) : fieldValue(c, x)) || "Not filled in"}</dd></div>`).join("")}</dl>${row(btn("Change these", "session-edit"))}`);
}
export function messageFor(kit, c, here) {
  const m = kit.demo.message, link = /^https?:/.test(here) ? `${here.split("#")[0]}#/${kit.id}/collect/forms/${c.id}/${m.side}` : "[The link goes here once PACT is online]";
  const fill = { first: (c.name || "there").split(" ")[0], date: niceDate(c.date), link, sender: c.observer || "", ...c.groups };
  return { link, subject: m.subject, text: m.text.replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? "") };
}
export function askCard(ctx) {
  const { kit } = ctx, c = sessionOf(kit), m = messageFor(kit, c, location.href), a = (kit.ui.asking ||= {});
  if (a.id !== c.id) Object.assign(a, { id: c.id, text: m.text, to: "", said: "" });
  return `<section class="card" id="ask"><h2>Ask ${esc(c.name || "someone")} for the form</h2><p>PACT writes the message. <strong>You check it and send it yourself,</strong> from your own email.</p>
    ${text("ask-to", "Their email address. It isn't kept.", a.to, "ask", "to")}${text("ask-text", "The message", a.text, "ask", "text", { long: true }).replace('rows="2"', 'rows="10"')}
    ${row(btn("Open it in my email app", "ask-mail", "", { main: true }), btn("Copy the message", "ask-copy", "text"), btn("Copy only the link", "ask-copy", "link"), btn("Look at their form first", "form-open", kit.demo.message.side), btn("Close", "ask-close"))}<p role="status">${a.said ? status("good", a.said) : ""}</p>${quiet("PACT doesn't send anything. This is a demo, so use made-up information.")}</section>`;
}

export function collectHome(ctx) {
  const { kit, state } = ctx, t = kit.template, forms = formsOf(kit), two = Boolean(t.organization?.perspectives), order = t.collection?.sequence || [], own = ownOf(kit, state.role);
  if (!(t.items || []).length) return card("No questions yet", `<p>This project's questions get written in the setup interview, so there is no form to fill in.</p>`, "chosen");
  if (own && kit.ui.person && kit.ui.person !== "live") kit.ui.person = own;
  const people = kit.demo?.people ? kit.collections.filter(c => c.name && (!own || c.id === own)) : [], who = personOf(kit);
  const cards = forms.map(f => {
    const s = saved(kit, f.key), done = s?.state === "sent", mine = !two || state.role === "owner" || state.role === f.role;
    const before = who ? null : order.slice(0, order.indexOf(f.key)).find(k => !sent(kit, k)), roleName = (t.organization?.roles || []).find(r => r.id === f.role)?.label || f.label;
    const read = two && done && mayRead(kit, state.role, f), asWho = two && !mine ? ` as the ${esc(roleName.toLowerCase())}` : "";
    return `<section class="card"><h2>${esc(f.label)}</h2>
      <p>${!s ? status("none", "Not started") : done ? status("good", "Sent") : status("watch", `Draft, ${count(Object.keys(s.answers).length, "answer")} so far`)}</p>
      ${two && done && !read ? "<p>Hidden from you until it is released.</p>" : ""}${before ? `<p>Opens after this is sent: ${esc(labelOf(kit, before))}.</p>` : ""}
      ${!done && !before ? row(btn(`${s ? "Continue" : "Start"}${asWho}`, "form-open", f.key, { main: true }), s && mine ? btn("Start blank", "form-clear", f.key) : "") : ""}
      ${done ? row(read ? btn("Read it", "form-open", f.key, { main: true }) : "", two && mine ? btn("Change it", "form-reopen", f.key) : "", two ? "" : btn("Answer again as someone else", "form-clear", f.key)) : ""}
      ${who && mine && kit.changed?.(who.id, f.key) ? row(btn("Put the example back", "form-restore", f.key)) : ""}
      ${kit.demo?.message?.side === f.key && !done && !own ? row(btn("Ask for this form", "ask-open")) : ""}</section>`;
  });
  const all = two && forms.every(f => sent(kit, f.key)), hiding = all && !forms.every(f => mayRead(kit, state.role, f));
  return `${two && !who ? `<p class="note"><strong>Each side answers alone.</strong> ${order.length ? "The first form has to be sent before the second one opens. " : ""}In this demo, starting a form also switches who you are viewing as.</p>` : ""}
    ${t.privacy?.anonymous ? `<p class="note"><strong>No names.</strong> PACT doesn't ask who you are, and never matches your answers from one round to the next.</p>` : ""}
    ${people.length ? pickList("person", "Whose forms?", [...(own ? [] : [["live", "A new, blank session"]]), ...people.map(c => [c.id, c.name])], who?.id || "live", "person") : ""}
    ${all && !hiding ? card("Both forms are in", `<p>The two sides can now be compared.</p><p><a class="button main" href="${ctx.link("discover", "compare")}">See them side by side</a></p>`, "chosen") : ""}
    <div class="grid wide">${cards.join("")}${own ? "" : sessionCard(kit, kit.ui.editing)}</div>${kit.ui.askingOpen && kit.demo?.message ? askCard(ctx) : ""}`;
}

// The areas of a form, with how far along each one is. A tap jumps there.
function areas(kit, form, f, qs) {
  const secs = kit.template.sections?.filter(s => qs.some(q => q.section === s.id));
  if (!secs?.length || secs.length < 2) return "";
  const has = q => f.answers[q.id] !== undefined && f.answers[q.id] !== "", n = qs.filter(has).length;
  return `<details class="card areas"><summary><span class="title">${n} of ${qs.length} answered</span><span class="quiet">Jump to an area</span></summary><div class="options">${secs.map(s => { const mine = qs.filter(q => q.section === s.id), done = mine.filter(has).length; return btn(`${done === mine.length ? "✓ " : ""}${esc(s.name)}: ${done} of ${mine.length}`, "form-go", qs.indexOf(mine.find(q => !has(q)) || mine[0]), { cls: "full" }); }).join("")}${btn("Check and send", "form-go", qs.length, { cls: "full" })}</div></details>`;
}
// One tile for each question. Color, number and spoken label all say the same thing.
export function tiles(t, qs, answers, act, now) {
  return `<div class="tiles">${qs.map((q, i) => { const v = answers[q.id], o = scaleOf(t, q)?.options.find(x => x.value === v); return `<button type="button" class="tile ${toneOf(t, o?.points)} ${now === q.id ? "now" : ""}" data-act="${act}" data-arg="${act === "form-go" ? i : esc(q.id)}" aria-label="${esc(`${q.id} ${q.title || q.text}: ${v ? `${v}, ${o?.label}` : "no answer"}`)}"><b>${esc(v ?? "–")}</b><small>${esc(q.id)}</small></button>`; }).join("")}</div>`;
}

// How the work flows, and where each step tends to break.
const processCard = p => card(esc(p.label), `<ol class="flow">${p.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>${p.band ? `<p><strong>${esc(p.band)}.</strong></p>` : ""}
  <details><summary><span class="title">${esc(p.detailLabel)}</span></summary><ol class="spaced">${p.detail.map(d => `<li><strong>${esc(d.step)}.</strong> ${esc(d.good)}<br><span class="quiet">Breaks when ${esc(d.breaks)}</span></li>`).join("")}</ol></details>`);
const wordsCard = c => `<details class="card"><summary><span class="title">${esc(c.label)}</span></summary><dl>${c.items.map(i => `<div><dt>${esc(i.word)}</dt><dd>${esc(i.meaning)}</dd></div>`).join("")}</dl><p>${esc(c.text)}</p></details>`;
// An optional number with no right answer. It is never scored.
const startingNumber = (c, f) => { const v = f.numbers?.[c.id] || {}; return card(esc(c.ask), `${quiet(esc(c.text))}${text("num", esc(c.label), v.amount, "form-number", `${c.id}:amount`)}
  ${pickList("num-unit", "Unit", c.units.map(u => [u, upper(u)]), v.unit || c.units[0], "form-number", `${c.id}:unit`)}${pickList("num-from", "How do you know?", [["", "Choose one, or skip"], ...c.sources.map(s => [s, s])], v.source || "", "form-number", `${c.id}:source`)}`); };

export function formScreen(ctx) {
  const { kit } = ctx, t = kit.template, form = formsOf(kit).find(f => f.key === kit.ui.form), f = begin(kit, form), qs = questions(kit, form, f);
  const reading = f.state === "sent" && f.view, whose = personOf(kit) ? `${esc(personOf(kit).name)}. ` : "", mine = ctx.state.role === "owner" || ctx.state.role === form.role;
  const back = btn(reading ? "Close" : "Leave and keep the draft", "form-leave");
  if (form.perspective && !mine && !mayRead(kit, ctx.state.role, form)) return `<div class="phone"><h1 tabindex="-1">This form is hidden</h1>${card("", "<p>You can read it after it is released.</p>", "chosen")}${row(btn("Back to the forms", "form-leave", "", { main: true }))}</div>`;
  if (f.state === "sent" && !f.view) return `<div class="phone"><h1 tabindex="-1">Sent. Thank you.</h1>${card("", `<p>${status("good", "Delivered (simulated)")}</p><p>${form.perspective ? "The other side can't see your answers until they are released." : t.privacy?.anonymous ? "Your answers were added to the group with no name." : "Your answers were added to the results."}</p>${form.perspective && formsOf(kit).every(x => sent(kit, x.key)) && mayRead(kit, ctx.state.role, formsOf(kit).find(x => x !== form && x.key !== form.key)) ? `<p>Both forms are in.</p><p><a class="button" href="${ctx.link("discover", "compare")}">See them side by side</a></p>` : ""}${t.privacy?.notesStayOnDevice ? "<p>Your private notes stayed on this device.</p>" : ""}`, "chosen")}
    ${form.perspective || !f.last ? "" : ownResult(kit, f.last)}
    ${row(btn("Back to the forms", "form-leave", "", { main: true }))}</div>`;

  if (f.at < 0) { // the start page
    const first = t.collection?.scopeSetBy, scopes = t.collection?.scopes, [hello] = contentOf(t, "welcome");
    return `<div class="phone">${quiet(whose + esc(form.label))}<h1 tabindex="-1">${esc(hello?.heading || "Before you start")}</h1>
      ${(hello?.text || []).map(x => `<p>${esc(x)}</p>`).join("")}
      ${noteOf(kit) ? `<p>${esc(noteOf(kit))}</p>` : ""}${form.direction ? `<p>${esc(form.direction)}</p>` : ""}
      ${card("What to know", list([...(hello?.points || []).map(p => `<strong>${esc(p.label)}:</strong> ${esc(p.text)}`), `${count(qs.length, "question")}.`, form.perspective ? "The other side can't see your answers until they are released." : t.privacy?.anonymous ? "Nobody will know which answers are yours." : form.names === false ? "You give your role, not your name." : form.names ? "Your name goes with your answers." : "You can stop and come back.", "Your draft stays here until you send it."]))}
      ${contentOf(t, "process").filter(p => p.detail).map(processCard).join("")}
      ${unitsOf(kit).length ? unitPick(kit) + card("Already filled in for you", `<dl class="facts">${(t.collection?.unitFields || []).map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(unitNow(kit)[x.id] || "Not filled in")}</dd></div>`).join("")}</dl>`) : ""}
      ${t.stages ? pickList("stage", "Where is this place today?", t.stages.map(s => [s.id, s.label]), f.stage, "form-stage") + `<p id="stage-note" class="quiet">This stage has ${count(qs.length, "question")}.</p>` : ""}
      ${scopes ? (first === form.key ? pickList("scope", "What are you rating?", scopes.map(s => [s.id, s.label]), f.scope, "form-scope") + quiet("The other person will see this choice, so you both rate the same thing.")
        : card("What you are rating", `<p><strong>${esc(scopes.find(s => s.id === f.scope)?.label)}</strong></p><p>Chosen on the first form, so you both rate the same thing. ${count((t.items || []).length - qs.length, "question is", "questions are")} left out.</p>`)) : ""}
      ${row(btn("Begin", "form-go", 0, { main: true }), demoFor(kit, form) ? btn("Fill in made-up answers", "form-demo") : "", back)}</div>`;
  }

  if (f.at >= qs.length && reading) return `<div class="phone">${quiet(whose + esc(form.label))}<h1 tabindex="-1">Everything in this form</h1>${card("All answers", `<p>Tap one to read it.</p>${tiles(t, qs, f.answers, "form-go")}`, "chosen")}
      ${form.summary.length ? card("Wrap-up", `<dl>${form.summary.map(x => `<div><dt>${esc(x)}</dt><dd>${esc(niceDate(f.summary[x])) || "Nothing written"}</dd></div>`).join("")}</dl>`) : ""}${row(mine ? btn("Change it", "form-reopen", form.key) : "", back)}</div>`;
  if (f.at >= qs.length) { // check and send
    const blank = qs.filter(i => !(i.id in f.answers) || f.answers[i.id] === ""), notes = notesMissing(kit, form, f);
    const jump = i => `<li>${btn(esc(`${i.id} ${i.title || i.text}`), "form-go", qs.indexOf(i), { cls: "full" })}</li>`;
    const low = qs.filter(i => i.critical && toneOf(t, scaleOf(t, i)?.options.find(o => o.value === f.answers[i.id])?.points) === "bad");
    return `<div class="phone">${quiet(whose + esc(form.label))}<h1 tabindex="-1">Check and send</h1>
      ${notes.length ? card(`${status("watch", count(notes.length, "note"))} needed first`, `<p>These ratings need a short note. Tap one to add it.</p><ul class="plain">${notes.map(jump).join("")}</ul>`, "chosen") : card(status("good", "Ready to send"), "<p>After you send, your answers are locked.</p>", "chosen")}
      ${kit.template.sections && form.perspective ? card("Your answers", `<p>Tap one to change it.</p>${tiles(t, qs, f.answers, "form-go")}`) : ""}
      ${low.length ? card(status("bad", "Critical follow-up"), `<p>${low.map(i => esc(i.title || i.text)).join(", ")}. A low rating here always gets a review.</p>`) : ""}
      ${blank.length ? card(`${count(blank.length, "question")} not answered`, `<p>You can still send. ${t.privacy?.anonymous ? "" : "They are recorded as unanswered, never as a low score."}</p><ul class="plain">${blank.map(jump).join("")}</ul>`) : ""}
      ${form.summary.length ? `<details class="card"><summary><span class="title">Wrap-up, optional</span></summary>${form.summary.map((s, i) => (/date$/i.test(s) ? dateIn(`sum-${i}`, esc(s), f.summary[s], "form-summary", s) : text(`sum-${i}`, esc(s), f.summary[s], "form-summary", s, { long: true }))).join("")}</details>` : ""}
      ${row(notes.length ? "" : btn("Send", "form-send", "", { main: true }), btn("Back to the questions", "form-go", qs.length - 1), back)}</div>`;
  }

  const item = qs[f.at], scale = scaleOf(t, item), sec = !form.perspective && t.sections?.find(s => s.id === item.section), value = f.answers[item.id], need = needOf(kit, form, f, item), ask = t.collection?.supportRequests;
  const locked = reading ? "disabled" : "", rubric = item.anchors ? `<details class="card"><summary><span class="title">What every rating means</span></summary>${list(Object.entries(item.anchors).reverse().map(([v, x]) => `<strong>${esc(v)} ${esc(scale?.options.find(o => o.value === v)?.label)}.</strong> ${esc(x)}`), "spaced")}</details>` : "";
  const prompt = kit.demo?.prompts?.[item.id]?.[form.perspective];
  const wantsNote = form.perspective && (t.rules || []).some(r => r.kind === "require");
  const field = !scale || !scale.options.length
    ? `${scale || (t.scales?.length && !item.type) ? quiet("The answer choices for this question aren't written yet, so this takes free text for now.") : ""}${text("answer", "Your answer", value, "form-text", item.id, { long: true })}`
    : `<fieldset><legend>${item.optional ? "Your answer (optional)" : "Your answer"}</legend>${scale.options.map(o => { const on = o.value === value, meaning = item.anchors?.[o.value] || o.meaning;
      return `<label class="choice ${on ? "picked" : ""}"><input type="radio" name="answer" value="${esc(o.value)}" ${on ? "checked" : ""} ${locked} data-in="form-answer" data-arg="${esc(item.id)}"><span>${item.anchors ? `<b>${o.missing ? "–" : esc(o.value)}</b> ` : ""}${esc(o.label)}${meaning && (on || !item.anchors) ? `<small>${esc(meaning)}</small>` : ""}</span></label>`; }).join("")}</fieldset>`;
  const request = f.requests[item.id];
  return `<div class="phone"><div class="meter" aria-hidden="true"><i class="fill" style="--done:${(100 * (f.at + 1)) / qs.length}%"></i></div>
    ${sec?.weight ? quiet(`${esc(sec.name)}. This section is worth ${sec.weight} points.`) : ""}${quiet(`${whose}${esc(form.label)}: question ${f.at + 1} of ${qs.length}`)}${reading ? `<p>${status("none", "Sent, so this is only for reading.")}</p>` : ""}
    <h1 tabindex="-1" class="ask">${esc(item.title || item.text)}</h1>${item.title ? `<p>${esc(item.text)}</p>` : ""}${item.critical ? `<p>${status("watch", "Critical. It is always reviewed.")}</p>` : ""}${item.mustHave ? `<p>${status("watch", "Must-have")}</p>` : ""}
    ${field}${rubric}
    ${sec ? contentOf(t, "section-tip").filter(c => c.section === sec.id).map(c => `<p class="note"><strong>Tip.</strong> ${esc(c.text)}</p>`).join("") + contentOf(t, "definitions").filter(c => c.section === sec.id).map(wordsCard).join("") : ""}
    ${sec && qs.filter(q => q.section === sec.id).at(-1) === item ? contentOf(t, "starting-number").filter(c => c.section === sec.id).map(c => startingNumber(c, f)).join("") : ""}
    ${wantsNote ? text("note", `${prompt ? `${esc(prompt)}<br>` : ""}${esc(form.prompt || "Note")} ${need ? (need.required ? `(needed${need.need === "justification" ? ": say why" : ""})` : "(optional)") : ""}`, f.notes[item.id], "form-note", item.id, { long: true, readonly: reading }) : ""}
    ${t.privacy?.notesStayOnDevice ? text("note", "Private note. It stays on this device and is never sent.", f.notes[item.id], "form-note", item.id, { long: true }) : ""}
    ${reading && request ? card("Asked for help", `<p>${esc(upper(request.type))}: ${esc(request.issue || "")}</p>`) : ""}
    ${ask?.enabled && !reading && ask.from.includes(form.key) ? `<details class="card" ${request ? "open" : ""}><summary><span class="title">Ask for help with this</span></summary>
      ${pickList("req-type", "What kind of help?", [["", "No request"], ...ask.types.map(x => [x, upper(x)])], request?.type || "", "form-request-type", item.id)}
      ${request ? text("req-text", "What do you need, and why?", request.issue, "form-request", item.id, { long: true }) + `<p>${status("watch", "It is sent with your form, and gets its own status.")}</p>` : ""}</details>` : ""}
    ${row(reading && !f.at ? "" : btn("Back", "form-go", f.at - 1), btn(f.at + 1 < qs.length ? "Next" : reading ? "See everything" : "Check and send", "form-go", f.at + 1, { main: true }))}
    ${areas(kit, form, f, qs)}
    ${row(btn(reading ? "See everything" : "Skip to the end", "form-go", qs.length), reading && mine ? btn("Change it", "form-reopen", form.key) : "", back)}</div>`;
}

const current = ({ kit }) => { const form = formsOf(kit).find(x => x.key === kit.ui.form); return { form, f: begin(kit, form) }; };
const steps = {
  "form-open"(ctx, key) {
    const { kit } = ctx, form = formsOf(kit).find(f => f.key === key), f = begin(kit, form);
    if (f.state === "sent") Object.assign(f, { view: true, at: 0 }); else if (form.perspective && ctx.state.role !== "owner") ctx.state.role = form.role; else if (form.perspective && !personOf(kit)) ctx.state.role = form.role;
    kit.ui.form = key; return "top";
  },
  "form-leave"(ctx) { ctx.kit.ui.form = null; return "top"; },
  "form-clear"(ctx, key) { ctx.kit.forms[slot(ctx.kit, key)] = undefined; const c = personOf(ctx.kit), s = c?.submissions.find(x => x.perspective === key); if (s) Object.assign(s, { state: "not started", answers: {}, evidence: {}, summary: {}, supportRequests: [] }); },
  "form-reopen"(ctx, key) {
    const { kit } = ctx, f = saved(kit, key), c = sessionOf(kit);
    Object.assign(f, { state: "draft", view: false, before: { ...f.answers }, at: Math.max(0, f.at) }); c.released = false;
    if (!personOf(kit)) c.submissions = c.submissions.filter(s => s.perspective !== key);
    kit.ui.form = key; return "top";
  },
  "form-restore"(ctx, key) { ctx.kit.restore(personOf(ctx.kit).id, key); ctx.kit.forms[slot(ctx.kit, key)] = undefined; },
  "session-edit"(ctx) { ctx.kit.ui.editing = !ctx.kit.ui.editing; },
  "ask-open"(ctx) { ctx.kit.ui.askingOpen = true; return "ask"; },
  "ask-close"(ctx) { ctx.kit.ui.askingOpen = false; },
  "ask-mail"(ctx) { const a = ctx.kit.ui.asking; a.said = "Your email app should open with the message in it."; ctx.leave(`mailto:${encodeURIComponent(a.to.trim()).replace("%40", "@")}?subject=${encodeURIComponent(ctx.kit.demo.message.subject)}&body=${encodeURIComponent(a.text)}`); },
  async "ask-copy"(ctx, what) {
    const a = ctx.kit.ui.asking, c = sessionOf(ctx.kit), value = what === "link" ? messageFor(ctx.kit, c, location.href).link : a.text;
    try { await navigator.clipboard.writeText(value); a.said = "Copied."; } catch { a.said = "Your browser didn't allow copying. Select the message and copy it yourself."; }
    ctx.draw();
  },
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
    Object.assign(f, { state: "sent", view: false, before: null });
    if (form.perspective && !personOf(kit)) {
      sessionOf(kit);
      if (f.scope) kit.live.scope = f.scope;
      kit.live.submissions.push({ perspective: form.perspective, state: "submitted", answers: keep(f.answers), evidence: keep(f.notes), summary: f.summary,
        supportRequests: Object.entries(f.requests).filter(([id]) => asked.has(id)).map(([item, r]) => ({ ...r, item, status: "received" })) });
    } else if (!form.perspective) { f.last = { role: form.role, stage: f.stage, date: new Date().toLocaleDateString("en-CA"), answers: keep(f.answers), ...(unitsOf(kit).length ? { unit: unitNow(kit).id } : {}), ...(f.numbers ? { numbers: copyOf(f.numbers) } : {}) }; (kit.sentIn ||= []).push(f.last); } // private notes are not copied
    return "top";
  },
};
const typing = {
  person(ctx, _, v) { Object.assign(ctx.kit.ui, { person: v, item: null, more: false, form: null, askingOpen: false }); return "draw"; },
  session(ctx, id, v) { const c = sessionOf(ctx.kit), x = ctx.kit.demo.session.find(y => y.id === id); if (x.group) { c.groups = { ...c.groups, [id]: v }; if (c.details) c.details = Object.values(c.groups); } else c[id] = v; },
  ask(ctx, k, v) { ctx.kit.ui.asking[k] = v; },
  "form-stage"(ctx, _, v) { current(ctx).f.stage = v; return "draw"; },
  "form-scope"(ctx, _, v) { current(ctx).f.scope = v; return "draw"; },
  "form-answer"(ctx, id, v) { current(ctx).f.answers[id] = v; return "draw"; },
  "form-text"(ctx, id, v) { current(ctx).f.answers[id] = v; },
  "form-note"(ctx, id, v) { current(ctx).f.notes[id] = v; },
  "form-number"(ctx, arg, v) { const { f } = current(ctx), [id, part] = arg.split(":"); ((f.numbers ||= {})[id] ||= {})[part] = v; },
  "form-summary"(ctx, id, v) { current(ctx).f.summary[id] = v; },
  "form-request-type"(ctx, id, v) { const { f } = current(ctx); if (v) f.requests[id] = { ...f.requests[id], type: v }; else delete f.requests[id]; return "draw"; },
  "form-request"(ctx, id, v) { current(ctx).f.requests[id].issue = v; },
};

// Whatever changes a form also updates the person it belongs to.
const inStep = all => Object.fromEntries(Object.entries(all).map(([k, fn]) => [k, (ctx, ...rest) => { const out = fn(ctx, ...rest); keepInStep(ctx.kit); return out; }]));
export const collectActs = inStep(steps);
export const collectInputs = inStep(typing);


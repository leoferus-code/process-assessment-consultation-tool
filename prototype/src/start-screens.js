// Start from scratch: the five questions and the review page, as Ricardo approved them on 2026-12-21.
import { VERBATIM, pickedVerbatim, clientWords, namesIn, questionsIn, emptyParts, beforePublishing, leftOut } from "./start.js";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const bullets = items => `<ul>${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`;

export const START_STEPS = ["about", "who", "how", "questions", "after"];
const CHOICES = {
  who: [["anon", "Anyone, with no names", "Good for honest comments."], ["roles", "People in different roles", "Compare how each role sees it."], ["sides", "Two sides look at the same thing", "One rates, the other rates too. Each stays hidden until both are released."], ["verbatim", "Verbatim by the client", "Type exactly what the client said. PACT keeps it word for word."]],
  how: [["words", "In their own words", "No scores and no colors."], ["scale", "On a rating scale", "You write what each rating means."], ["yes", "Yes, partly or no", "Quick to answer. Good for checklists."], ["mix", "A mix", "Choose for each question."], ["verbatim", "Verbatim by the client", "Type exactly how the client wants people to answer."]],
  after: [["themes", "Show the main themes"], ["flag", "Point out what needs attention"], ["plan", "Make an action plan"], ["again", "Ask again later and compare"], ["verbatim", "Verbatim by the client", "Type exactly what the client wants."]],
};
const labelOf = (key, id) => CHOICES[key].find(c => c[0] === id)?.[1] || "";

const field = (id, label, value, hint, long) => `<label class="field" for="${id}">${label}${long
  ? `<textarea id="${id}" rows="3" placeholder="${esc(hint)}">${esc(value)}</textarea>` : `<input id="${id}" value="${esc(value)}" placeholder="${esc(hint)}" autocomplete="off">`}</label>`;
const fields = (key, values, label, hints = []) => values.map((v, i) => field(`${key}-${i}`, `${label} ${i + 1}`, v, hints[i])).join("");
const adder = (key, label) => `<p><button type="button" class="button" data-add="${key}">+ ${label}</button></p>`;
const options = (a, key) => `<div class="options">${CHOICES[key].map(([id, title, more]) => {
  const on = key === "after" ? a.after.includes(id) : a[key] === id;
  return `<button type="button" class="card option ${on ? "picked" : ""}" aria-pressed="${on}" data-pick="${key}:${id}"><span class="title">${on ? "✓ " : ""}${title}</span>${more ? `<span class="quiet">${more}</span>` : ""}</button>`;
}).join("")}</div>${pickedVerbatim(a, key) ? field(`verbatim-${key}`, "The client's exact words", a.verbatim[key], "Type or paste them here", true) : ""}`;

const BODY = {
  about: (a, hints) => ["What do you want to find out?", "Any subject works. Use your own words.", field("topic", "The subject", a.topic, hints.topic) + field("decision", "The decision this will help you make", a.decision, hints.decision, true)],
  who: (a, hints) => ["Who will answer?", "You can change this until you publish.", options(a, "who")
    + (a.who === "roles" ? fields("names", a.names, "Role", hints.roles) + adder("names", "Add a role") : a.who === "sides" ? fields("names", a.names.slice(0, 2), "Side", hints.sides) : "")],
  how: a => ["How will they answer?", "Scores only exist if you turn them on.", options(a, "how")],
  questions: (a, hints) => ["What will you ask?", "One is enough to begin. You can skip this and come back.", fields("questions", a.questions, "Question", hints.questions) + adder("questions", "Add a question")],
  after: a => ["What should happen with the answers?", "Pick as many as you like.", options(a, "after")],
};

export function soFar(a) {
  const quote = key => (clientWords(a, key) ? `"${clientWords(a, key).trim()}"` : "");
  const names = ["roles", "sides"].includes(a.who) && namesIn(a).length ? `: ${namesIn(a).join(", ")}` : "";
  const rows = [["Subject", a.topic.trim()], ["Decision", a.decision.trim()], ["Who answers", quote("who") || labelOf("who", a.who) + names], ["How they answer", quote("how") || labelOf("how", a.how)],
    ["Questions", questionsIn(a).length || ""], ["Afterward", a.after.map(id => (id === "verbatim" && quote("after")) || labelOf("after", id)).join(", ")]];
  return `<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd ${v ? "" : 'class="quiet"'}>${v ? esc(v) : "Empty"}</dd></div>`).join("")}</dl>`;
}

export function questionScreen(step, a, hints) {
  const i = START_STEPS.indexOf(step), [title, line, body] = BODY[step](a, hints);
  return `<p class="quiet">Start from scratch: step ${i + 1} of ${START_STEPS.length}</p>
    <div class="meter" aria-hidden="true">${START_STEPS.map((_, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div>
    <div class="two"><section><h1 tabindex="-1">${title}</h1><p class="lead">${line}</p>${body}
      <p class="moves"><a class="button" href="${i ? `#/new/${START_STEPS[i - 1]}` : "#/"}">${i ? "Back" : "Back to Home"}</a><a class="button main" href="#/new/${START_STEPS[i + 1] || "review"}">${START_STEPS[i + 1] ? "Next" : "See my project"}</a>
      ${i ? "" : '<button type="button" class="button" data-do="example">Fill in an example</button>'}<button type="button" class="button" data-do="restart">Start over</button></p></section>
    <aside class="card chosen"><h2>Your project so far</h2><div id="so-far">${soFar(a)}</div></aside></div>`;
}

export function reviewScreen(a, links) {
  const empty = emptyParts(a), out = leftOut(a), quotes = Object.keys(VERBATIM).filter(k => clientWords(a, k));
  return `<p class="quiet">Start from scratch: review</p><h1 tabindex="-1">${esc(a.topic.trim() || "Your project")}</h1>
    <section class="card chosen"><p class="number">${empty.length ? `! ${empty.length} ${empty.length === 1 ? "thing" : "things"} still empty` : "✓ All five answered"}</p>
      <p>${empty.length ? "Tap one to fill it in. PACT never guesses for you." : "Nothing goes out until you publish."}</p>
      ${empty.length ? `<div class="options">${empty.map(([step, text]) => `<a class="button full" href="#/new/${step}">${esc(text)}</a>`).join("")}</div>` : ""}</section>
    <div class="grid wide">
      <section class="card"><h2>Your answers</h2>${soFar(a)}<p><a class="button" href="#/new/about">Change something</a></p></section>
      ${quotes.length ? `<section class="card"><h2>The client's exact words</h2><p>Kept word for word. PACT doesn't reword them or turn them into settings by itself.</p>${quotes.map(k => `<p><strong>${VERBATIM[k]}</strong></p><blockquote>${esc(a.verbatim[k])}</blockquote>`).join("")}</section>` : ""}
      ${out.length ? `<section class="card"><h2>Left out</h2><p>You didn't ask for these, so people won't see them:</p>${bullets(out)}</section>` : ""}
      <section class="card"><h2>Before you publish</h2>${bullets(beforePublishing(a))}</section>
      <section class="card"><h2>Always on</h2>${bullets(["Small groups stay hidden.", ...(a.who === "sides" ? ["Each side stays hidden from the other until release."] : []), "It all works with AI off."])}</section>
    </div>
    <h2 class="big">What next?</h2>
    <div class="grid wide">
      <section class="card"><h2>Save it as a file</h2><p>This prototype keeps nothing. Refreshing or closing the page clears your project, so save it to keep it.</p>
        <p><strong>! Real client words?</strong> Keep that file in the private repository. Never put it in the public one.</p><p><button type="button" class="button main" data-do="save">Save as a file</button></p></section>
      <section class="card"><h2>Keep building</h2><p>See your project in Build. The full settings come later in Wave B.</p><p><a class="button" href="${links.build}">Open Build</a></p></section>
      <section class="card"><h2>See what people will be asked</h2><p>Opens Collect. The phone form comes later in Wave B.</p><p><a class="button" href="${links.collect}">Open Collect</a></p></section>
    </div>`;
}

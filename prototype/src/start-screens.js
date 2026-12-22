// Start from scratch: the five questions and the review page, as Ricardo approved them on 2026-12-21.
import { VERBATIM, pickedVerbatim, clientWords, namesIn, questionsIn, emptyParts, beforePublishing, leftOut } from "./start.js";

import { esc } from "./ui.js";
import { ACCEPTS } from "./upload.js";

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
// "after" takes any number of answers, so its choices are real checkboxes. The others take one.
const options = (a, key) => `<div class="options" ${key === "after" ? 'role="group" aria-label="Choose all that apply"' : ""}>${CHOICES[key].map(([id, title, more]) => {
  const on = key === "after" ? a.after.includes(id) : a[key] === id;
  if (key === "after") return `<button type="button" class="card option many ${on ? "picked" : ""}" role="checkbox" aria-checked="${on}" data-pick="${key}:${id}"><span class="box" aria-hidden="true">${on ? "✓" : ""}</span><span><span class="title">${title}</span>${more ? `<span class="quiet">${more}</span>` : ""}</span></button>`;
  return `<button type="button" class="card option ${on ? "picked" : ""}" aria-pressed="${on}" data-pick="${key}:${id}"><span class="title">${on ? "✓ " : ""}${title}</span>${more ? `<span class="quiet">${more}</span>` : ""}</button>`;
}).join("")}</div>${pickedVerbatim(a, key) ? field(`verbatim-${key}`, "The client's exact words", a.verbatim[key], "Type or paste them here", true) : ""}`;

// Bring in a list someone already has. "up" holds what was found, until the person adds it or cancels.
const KIND_NAMES = { "": "Not decided yet", words: "In their own words", scale: "On a rating scale", yes: "Yes, partly or no" };
function uploadCard(a, up) {
  if (up.found) {
    const n = up.found.filter(f => f.on).length, kinds = up.found.some(f => f.kind), uses = kinds && ["", "mix"].includes(a.how);
    return `<section class="card upload" id="upload"><h2>Check what PACT found</h2><p>${up.found.length} ${up.found.length === 1 ? "line" : "lines"} in ${esc(up.name)}. Tap a line to keep it or leave it out. The wording stays as it is, without its number or bullet.</p>${up.found.more ? `<p><strong class="status-watch">! Only the first ${up.found.length} are here. ${up.found.more} more were left out. Split the list and bring in the rest after.</strong></p>` : ""}
      <div class="options">${up.found.map((f, i) => `<button type="button" class="button full ${f.on ? "on" : ""}" aria-pressed="${f.on}" data-up="tick:${i}">${f.on ? "✓ " : ""}${esc(f.text)}${f.why || (uses && f.kind) ? `<small>${esc(f.why || KIND_NAMES[f.kind])}</small>` : ""}</button>`).join("")}</div>
      ${uses ? `<p>Your file says how some questions are answered. ${a.how === "mix" ? "PACT will use that." : "Adding them sets this page to \"A mix\"."}</p>` : ""}
      <p class="moves"><button type="button" class="button main" data-up="add" ${n ? "" : "disabled"}>Add ${n} ${n === 1 ? "question" : "questions"}</button><button type="button" class="button" data-up="cancel">Cancel</button></p></section>`;
  }
  return `<section class="card upload" id="upload"><h2>Upload questions</h2><p>Already have a list? Bring it in. You check every question before it is added.</p>
    <p class="moves"><button type="button" class="button main" data-up="choose">Choose a file</button><button type="button" class="button" data-up="paste">${up.paste ? "Close the paste box" : "Paste a list"}</button></p>
    <input type="file" id="up-file" accept="${ACCEPTS}" hidden aria-label="Choose a file with questions">
    ${up.paste ? `${field("pasted", "Paste your questions, one on each line", up.text, "", true).replace('rows="3"', 'rows="6"')}<p class="moves"><button type="button" class="button main" data-up="read">Find the questions</button></p>` : ""}
    <p role="status">${up.problem ? `<strong class="status-watch">! ${esc(up.problem)}</strong>` : up.said ? `<strong class="status-good">✓ ${esc(up.said)}</strong>` : ""}</p>
    <p class="quiet">Word, Excel, CSV or plain text. The file is read on this device and isn't sent anywhere.</p></section>`;
}
const kindPick = (a, i) => `<label class="field" for="kinds-${i}">How is question ${i + 1} answered?<select id="kinds-${i}">${Object.entries(KIND_NAMES).map(([k, t]) => `<option value="${k}" ${(a.kinds?.[i] || "") === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;

const BODY = {
  about: (a, hints) => ["What do you want to find out?", "Any subject works. Use your own words.", field("topic", "The subject", a.topic, hints.topic) + field("decision", "The decision this will help you make", a.decision, hints.decision, true)],
  who: (a, hints) => ["Who will answer?", "You can change this until you publish.", options(a, "who")
    + (a.who === "roles" ? fields("names", a.names, "Role", hints.roles) + adder("names", "Add a role") : a.who === "sides" ? fields("names", a.names.slice(0, 2), "Side", hints.sides) : "")],
  how: (a, hints, up) => ["How will they answer?", "Scores only exist if you turn them on.", options(a, "how") + uploadCard(a, up)],
  questions: (a, hints, up) => ["What will you ask?", "One is enough to begin. You can skip this and come back.", (a.how === "mix"
    ? a.questions.map((q, i) => `<div class="block">${field(`questions-${i}`, `Question ${i + 1}`, q, hints.questions[i])}${kindPick(a, i)}</div>`).join("")
    : fields("questions", a.questions, "Question", hints.questions)) + adder("questions", "Add a question") + uploadCard(a, up)],
  after: a => ["What should happen with the answers?", "Choose all that apply. They can all happen.", options(a, "after")],
};

export function soFar(a) {
  const quote = key => (clientWords(a, key) ? `"${clientWords(a, key).trim()}"` : "");
  const names = ["roles", "sides"].includes(a.who) && namesIn(a).length ? `: ${namesIn(a).join(", ")}` : "";
  const rows = [["Subject", a.topic.trim()], ["Decision", a.decision.trim()], ["Who answers", quote("who") || labelOf("who", a.who) + names], ["How they answer", quote("how") || labelOf("how", a.how)],
    ["Questions", questionsIn(a).length || ""], ["Afterward", a.after.map(id => (id === "verbatim" && quote("after")) || labelOf("after", id)).join(", ")]];
  return `<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd ${v ? "" : 'class="quiet"'}>${v ? esc(v) : "Empty"}</dd></div>`).join("")}</dl>`;
}

export function questionScreen(step, a, hints, up = {}) {
  const i = START_STEPS.indexOf(step), [title, line, body] = BODY[step](a, hints, up);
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
      <section class="card"><h2>Keep building</h2><p>See your project in Build. Change settings there in three different ways.</p><p><a class="button" href="${links.build}">Open Build</a></p></section>
      <section class="card"><h2>See what people will be asked</h2><p>Opens the phone form, with your own questions.</p><p><a class="button" href="${links.collect}">Open Collect</a></p></section>
    </div>`;
}

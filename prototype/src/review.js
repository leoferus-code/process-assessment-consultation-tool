// The review at the end of a phase. The words come from the review document. This page adds the buttons.
import { esc, card, btn, row, text, status } from "./ui.js";

const KEY = "pact-review-answers";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let answers = load(), said = "";
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(answers)); } catch { /* lasts until the page closes */ } };
const all = review => review.sections.flatMap(s => s.decisions);
export const answersText = (list, given) => list.map(d => { const a = given[d.no] || {}; return `Decision ${d.no}, ${d.title} ${a.say === "yes" ? "Yes, as you recommend." : a.say === "talk" ? "Let's talk about it." : "Not answered yet."}${a.note?.trim() ? ` Note: ${a.note.trim()}` : ""}`; }).join("\n");

export function reviewPage(ctx) {
  const { review } = ctx, list = all(review), done = list.filter(d => answers[d.no]?.say).length, next = list.find(d => !answers[d.no]?.say);
  return `<h1 tabindex="-1">Your review of Phase 1</h1>${review.intro}
    ${review.approved ? card(status("good", "Approved"), "<p>There is nothing left to decide here. The review is kept for the record.</p>", "chosen") : `<section class="card chosen"><h2>${done === list.length ? status("good", `All ${list.length} decided`) : `${done} of ${list.length} decided`}</h2><p>${done === list.length ? "Copy your answers and paste them to your agent." : "Read the short version. Then decide one at a time, or say yes to everything."}</p>
      ${row(next ? btn(`Go to decision ${next.no}`, "rv-go", next.no, { main: true }) : "", next ? btn("Yes to everything I haven't answered", "rv-all") : "", done ? btn("Copy my answers", "rv-copy", "", { main: !next }) : "", done ? btn("Clear my answers", "rv-clear") : "")}<p role="status">${said ? status("good", said) : ""}</p>${done ? `<details><summary>See my answers</summary><pre tabindex="0" id="rv-text">${esc(answersText(list, answers))}</pre></details>` : ""}</section>`}
    ${review.sections.map(s => (s.decisions.length ? `<h2 class="big">${esc(s.title)}</h2>${s.html}${s.decisions.map(d => { const a = answers[d.no] || {};
      return `<section class="card" id="decision-${d.no}"><h2>${review.approved || a.say === "yes" ? "✓ " : a.say === "talk" ? "! " : ""}${d.no}. ${esc(d.title)}</h2>${d.html}${review.approved ? `<p>${status("good", "Yes, as recommended")}</p>` : row(btn("Yes, as recommended", "rv-say", `${d.no}:yes`, { on: a.say === "yes" }), btn("Let's talk about it", "rv-say", `${d.no}:talk`, { on: a.say === "talk" }))}${!review.approved && a.say === "talk" ? text(`rv-note-${d.no}`, "What would you change, or what do you want to ask?", a.note, "rv-note", d.no, { long: true }) : ""}</section>`; }).join("")}` : card(esc(s.title), s.html))).join("")}`;
}
export const reviewLine = review => { if (review.approved) return "Every decision was approved as recommended."; const n = all(review).filter(d => answers[d.no]?.say).length, of = all(review).length; return n === of ? `All ${of} decisions are answered.` : n ? `${n} of ${of} decisions answered so far.` : `${of} decisions are waiting for you, each with a recommendation.`; };

export const reviewActs = {
  "rv-say"(ctx, arg) { const [no, say] = arg.split(":"); said = ""; answers[no] = { ...answers[no], say: answers[no]?.say === say ? "" : say }; keep(); },
  "rv-all"(ctx) { for (const d of all(ctx.review)) if (!answers[d.no]?.say) answers[d.no] = { ...answers[d.no], say: "yes" }; keep(); return "top"; },
  "rv-go"(ctx, no) { return `decision-${no}`; },
  "rv-clear"() { if (confirm("Clear all your answers?")) { answers = {}; said = ""; keep(); } return "top"; },
  async "rv-copy"(ctx) { try { await navigator.clipboard.writeText(answersText(all(ctx.review), answers)); said = "Copied. Paste it to your agent."; } catch { said = "Your browser didn't allow copying. Open \"See my answers\" and copy them there."; } ctx.draw(); },
};
export const reviewInputs = { "rv-note"(ctx, no, v) { answers[no].note = v; keep(); } };

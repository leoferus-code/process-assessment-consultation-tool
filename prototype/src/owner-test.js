// The first-time owner test. A small bar stays on screen with the task, so the person can move around freely.
// It keeps only a label, times and the person's own words. Nothing is stored or sent.
import { esc, card, quiet, btn, row, text, status } from "./ui.js";

const TASKS = [
  { title: "Find out why", ask: who => `Open Discover. Someone is first on the list of people to talk to: ${who}. Find out why that person is first. Then explain it in your own words.`,
    hints: ["Look for the list called \"Talk to these people, in this order\". Tap the first person.", "On that person's page, read \"Why it is on the list\"."] },
  { title: "Change the rule", ask: () => "Now change the rule, so that big differences between two ratings come before everything else.",
    hints: ["The page you need is in Discover. Its name is about what comes first.", "Move the line about a gap of 3 or 2 up to the top. Then save it."] },
];
export const blankTest = () => ({ on: false, at: 0, label: "", began: 0, times: [], help: [0, 0], words: "", change: "", done: false });

// Task 2 is finished when the rule itself says so, not when the person says so.
export function ruleChanged(kit) {
  const top = (kit.template.rules || []).find(r => r.kind === "tier")?.tiers.find(t => t.tier === 1);
  return Boolean(top?.when.gap?.in);
}
const clock = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)} min ${s % 60} sec`; };
export const notesFrom = t => [`Tester: ${t.label.trim() || "not given"}`, `Time to explain the finding: ${clock(t.times[0] || 0)}`, `Hints used: ${t.help[0]}`, `In their own words: ${t.words.trim() || "nothing written"}`, `Time to change the rule: ${t.times[1] ? clock(t.times[1]) : "not finished"}`, `Hints used: ${t.help[1]}`, `Rule changed correctly: ${t.passed ? "yes" : "no"}`, `What confused them, in their words: ${t.change.trim() || "nothing written"}`].join("\n");

export function testPage(ctx) {
  const t = ctx.test;
  if (t.done) return `<h1 tabindex="-1">Thank you. That's it.</h1>${card("One last question", text("t-change", "What was confusing, or what would you change?", t.change, "t-change", "", { long: true }), "chosen")}
    ${card("Notes for the project owner", `<pre id="t-notes" tabindex="0">${esc(notesFrom(t))}</pre>${row(btn("Copy the notes", "t-copy", "", { main: true }), btn("Start a new test", "t-reset"))}<p role="status">${t.copied ? status("good", t.copied) : ""}</p>${quiet("Nothing is saved. Copy the notes before you close this page.")}`)}`;
  return `<h1 tabindex="-1">First-time owner test</h1><p class="lead">For someone who has never seen PACT. There are two small tasks. We are testing PACT, not you. If something is confusing, that is our mistake.</p>
    ${card("Before you start", `<ul><li>A bar at the bottom shows your task. It stays there while you look around.</li><li>There is a hint button if you get stuck.</li><li>Your time is counted, but there is no rush.</li></ul>${text("t-label", "A first name or a nickname. Nothing else.", t.label, "t-label")}${row(btn("Start task 1", "t-start", "", { main: true }))}`, "chosen")}
    ${card("For whoever is running the test", "<p>Don't help, point or explain. If they ask, say \"What would you try?\" The hint button counts each hint for you.</p>")}`;
}

export function testBar(ctx) {
  const t = ctx.test, task = TASKS[t.at], hints = task.hints.slice(0, t.help[t.at]);
  return `<div class="inside"><p><strong>Task ${t.at + 1} of 2: ${task.title}.</strong> ${esc(task.ask(ctx.firstName()))}</p>${hints.map(h => `<p>${status("watch", "Hint")} ${esc(h)}</p>`).join("")}
    ${t.at === 0 ? text("t-words", "Why is that person first?", t.words, "t-words", "", { long: true }) : ""}${t.miss ? `<p role="status">${status("watch", t.miss)}</p>` : ""}
    ${row(btn(t.at ? "I changed it" : "I explained it", "t-next", "", { main: true }), hints.length < task.hints.length ? btn("Give me a hint", "t-hint") : "", btn(t.at ? "I can't finish this" : "Stop the test", "t-stop"))}</div>`;
}

export const testActs = {
  "t-start"(ctx) { ctx.startTest(); return "top"; },
  "t-hint"(ctx) { ctx.test.help[ctx.test.at]++; },
  "t-next"(ctx) {
    const t = ctx.test; t.miss = "";
    if (t.at === 0) { if (!t.words.trim()) { t.miss = "Write a few words first."; return "t-words"; } t.times[0] = Date.now() - t.began; t.at = 1; t.began = Date.now(); return; }
    if (!ruleChanged(ctx.kit)) { t.miss = "Not changed yet. Remember to save it."; return; }
    t.times[1] = Date.now() - t.began; t.passed = true; ctx.endTest(); return "top";
  },
  "t-stop"(ctx) { ctx.endTest(); return "top"; },
  "t-reset"(ctx) { ctx.resetTest(); return "top"; },
  async "t-copy"(ctx) { const say = m => { ctx.test.copied = m; ctx.draw(); }; try { await navigator.clipboard.writeText(notesFrom(ctx.test)); say("Copied. Paste them to the project owner."); } catch { say("Your browser didn't allow copying. Select the notes and copy them yourself."); } },
};
export const testInputs = { "t-label"(ctx, _, v) { ctx.test.label = v; }, "t-words"(ctx, _, v) { ctx.test.words = v; }, "t-change"(ctx, _, v) { ctx.test.change = v; const n = document.getElementById("t-notes"); if (n) n.textContent = notesFrom(ctx.test); } };

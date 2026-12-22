// Connect your AI: three choices, and exactly what would leave PACT under each. No AI runs and no key is ever asked for.
import { compare, programCoverage, orderOf, describe, scoreOne, officialOf, levelRule, groupMinimum, suppress } from "./logic.js";
import { groupReport } from "./results.js";
import { answersIn } from "./units.js";
import { subjects, reasonText } from "./compare.js";
import { esc, list, count, card, quiet, upper, btn, row, option, status } from "./ui.js";

const stateOf = kit => (kit.ui.ai ||= { choice: null, connected: false, comments: false, names: false, limit: 10, log: [], answer: null });

// The gate. Everything an AI could get comes out of here, and nothing else does.
// Small groups and unreleased answers are left out before any switch is looked at, so no switch can bring them back.
export function whatIsSent(kit, { comments = false, names = false } = {}) {
  const t = kit.template, min = groupMinimum(t), out = [["Project", t.identity.name], ...(t.identity.purpose ? [["What it is for", t.identity.purpose]] : [])];
  if (t.comparison) {
    const all = kit.collections.filter(c => c.details).map(c => compare(t, c)), ready = all.filter(r => r.lead), cover = programCoverage(all);
    if (all.length) out.push(["Forms", `${cover.paired} of ${cover.total} have both sides`]);
    const tiers = suppress(orderOf(t).tiers.map(x => ({ id: x.tier, label: describe(x.when), count: ready.filter(r => r.lead.tier === x.tier).length })), min);
    for (const g of tiers.groups) if (!g.hidden && g.count) out.push([`Starts with: ${g.label}`, count(g.count, "person", "people")]);
    // One person's result is a group of one, so it needs the names switch, and only ever after release.
    const released = subjects(kit).filter(c => c.released);
    for (const c of released) {
      const r = compare(t, c); if (!r.lead) continue;
      if (names) out.push([c.name || (c.details ? `${upper(t.terms?.subject || "person")} ${c.label}` : c.subject), `${r.lead.item.title || r.lead.item.text}: ${reasonText(r.lead)}`]);
      if (comments && (names || released.length >= min)) for (const s of c.submissions) if (s.evidence?.[r.lead.id]) out.push(["Comment", s.evidence[r.lead.id]]);
    }
  }
  if (levelRule(t)) {
    const all = answersIn(kit), o = officialOf(t, all), s = o && scoreOne(t, o.answers, o.stage);
    if (s?.complete) { out.push(["Official result", `${Math.round(s.overall)}, ${s.level}`]); for (const x of s.sections) out.push([x.name, `${Math.round(x.score)}%`]); }
    for (const g of groupReport(kit, all).groups) if (!g.hidden && g.count) out.push([`Group: ${g.label}`, `${g.count} people, average ${Math.round(g.average)}`]);
  }
  for (const r of kit.demo?.rounds || []) if (r.count >= min) for (const x of r.themes) if (x.count >= min) { out.push([`Theme, ${r.label}`, `${x.name} (${min} or more people)`]); if (comments) out.push(["Comment", x.quote]); }
  const d = kit.demo?.dashboard;
  if (d) { out.push(["Overall", `${d.overall}%, ${d.responded} of ${d.invited} answered`]); for (const a of d.areas) out.push([a.label, `${a.score}%, ${a.validResponses === null ? "number of answers not known" : `${a.validResponses} answers`}`]); for (const g of suppress(d.groups, min).groups) if (!g.hidden) out.push([`Group: ${g.label}`, `${g.score}%, ${g.count} people`]); }
  if (kit.own) out.push(["Results", (kit.sentIn || []).length >= min ? `${kit.sentIn.length} people answered` : "Not enough answers to share anything"]);
  return out;
}

const CHOICES = {
  none: ["No AI", "PACT does all the math itself. You lose nothing but the written explanations.", "Nothing leaves PACT.", "Nobody pays anything."],
  account: ["Your own AI account, inside PACT", "An \"Explain this\" button appears in PACT. You connect it with a key, a long password from an AI company. An AI on your own server works too.", "Only what is in the box below, and only when you press the button. It goes to the AI you chose.", "The AI company bills you for what you use. You set a limit."],
  app: ["The AI app you already pay for", "You ask questions in that app, and it looks up the answers in your PACT.", "Finished results only, when you ask a question. The app can look, but it can't change anything.", "Your normal app subscription. No extra key."],
};
const providerOf = c => (c === "app" ? "Your AI app" : "Your AI account");

export function aiView(ctx) {
  const { kit } = ctx, u = stateOf(kit), on = u.choice && u.choice !== "none", sent = on ? whatIsSent(kit, u) : [], min = groupMinimum(kit.template);
  return `<h2 class="big">Do you want help from an AI?</h2><p class="lead">You can say no, and change your mind any time. The scores are the same either way, because PACT does the math, not the AI.</p>
    <div class="grid wide">${Object.entries(CHOICES).map(([id, [title, what, leaves, pays]]) => option(title, `${what}<br><strong>What leaves PACT:</strong> ${leaves}<br><strong>Who pays:</strong> ${pays}`, "ai-choice", id, u.choice === id)).join("")}</div>
    ${!u.choice ? card("Not sure?", "<p>Start with no AI. Everything works, and nothing leaves PACT.</p>", "chosen") : !on ? card(status("good", "Nothing leaves PACT"), "<p>Every score, list, plan and report works. You won't see an \"Explain this\" button.</p>", "chosen") : `
    <section class="card chosen"><h2>${u.connected ? status("good", "Connected (pretend)") : "Not connected yet"}</h2>
      <p>${u.choice === "account" ? "In the finished PACT you would paste your key once. PACT locks it away and never shows it again." : "In the finished PACT you would sign in to PACT from your AI app. Your copy has to be reachable over the internet, or through a safe tunnel."}</p>
      <p>${status("watch", "This demo never asks for a real key or sign-in.")}</p>${row(btn(u.connected ? "Disconnect" : "Pretend to connect", "ai-connect", "", { main: !u.connected }))}${u.gone ? `<p>${status("good", "Disconnected. The key was deleted, and nothing more can be sent.")}</p>` : ""}</section>
    <div class="grid wide">
      ${card("What may it see?", `<p>Both start switched off.</p>${row(btn("Written comments", "ai-share", "comments", { on: u.comments }))}<p>${u.comments ? "On. The AI can read what people wrote, but only what is listed below." : "Off. The AI never sees what people wrote."}</p>${row(btn("Names", "ai-share", "names", { on: u.names }))}<p>${u.names ? "On. People whose results were released are named, with their first finding." : "Off. Nobody is named."}</p>
        <h3>Never sent, whatever you switch on</h3>${list([`Groups of fewer than ${min} people${levelRule(kit.template) ? ". The official result is the one exception, because it stands for the whole place" : ""}`, "Answers that haven't been released", "Private notes on someone's device", "Passwords and keys"])}`)}
      ${card("Exactly what would be sent", `<p>${u.choice === "app" ? "The most your app could look up in this project today:" : "Every word the AI would get about this project today:"}</p><dl class="sent">${sent.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>${quiet("Switch comments or names on, and watch this list change. Some projects have none to add.")}`)}
      ${u.choice === "account" ? card("Your monthly limit", `<p>When the limit is reached, the AI stops. PACT keeps working.</p>${row(...[5, 10, 25].map(n => btn(`$${n} a month`, "ai-limit", n, { on: u.limit === n })))}`) : ""}
      ${u.connected ? card("Try it", `${row(btn(u.choice === "app" ? "Pretend to ask: \"What stands out?\"" : "Explain this", "ai-ask", "", { main: true }))}${u.answer ? `<blockquote>${esc(u.answer.text)}</blockquote><p>${status("watch", "Written in advance. In the finished PACT this would be marked as written by AI.")}</p><p><strong>Based on:</strong> ${esc(u.answer.from)}</p>${u.answer.decided ? `<p>${status("good", u.answer.decided === "keep" ? "Kept as a draft. A person still has to publish it." : "Thrown away. Nothing changed.")}</p>` : row(btn("Keep it as a draft", "ai-decide", "keep"), btn("Throw it away", "ai-decide", "drop"))}` : ""}`) : ""}
      ${card("A record of every request", u.log.length ? `<ul class="results">${u.log.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${quiet("It says what kind of information was sent, never the content.")}` : quiet("Nothing has been sent."))}</div>`}`;
}

export const aiActs = {
  "ai-choice"(ctx, id) { const u = stateOf(ctx.kit); if (u.choice !== id) Object.assign(u, { choice: id, connected: false, answer: null, gone: false }); },
  "ai-connect"(ctx) { const u = stateOf(ctx.kit); u.gone = u.connected; u.connected = !u.connected; u.answer = null; },
  "ai-share"(ctx, k) { const u = stateOf(ctx.kit); u[k] = !u[k]; u.answer = null; },
  "ai-limit"(ctx, n) { stateOf(ctx.kit).limit = Number(n); },
  "ai-ask"(ctx) {
    const u = stateOf(ctx.kit), facts = whatIsSent(ctx.kit, u).filter(([k]) => !["Project", "What it is for", "Comment"].includes(k)).slice(0, 2);
    u.answer = { text: facts.length ? `Two things stand out. ${facts.map(([k, v]) => `${k}: ${v}.`).join(" ")} The numbers don't say why, so ask the people involved.` : "There isn't enough here to explain yet.", from: facts.map(([k]) => k).join("; ") || "nothing yet" };
    u.log.unshift(`${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}: ${providerOf(u.choice)}. Sent: results${u.comments ? ", comments" : ""}${u.names ? ", names" : ""}. Asked by: you.`);
  },
  "ai-decide"(ctx, v) { stateOf(ctx.kit).answer.decided = v; },
};

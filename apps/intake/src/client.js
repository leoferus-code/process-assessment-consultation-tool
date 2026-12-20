/* The client's page: one round at a time, one section per screen, saved as they go. No topic words. */
import { el, sketch, canSpeak, speak, when } from "./ui.js";

const q = new URLSearchParams(location.search), KEY = q.get("k") || "", PREVIEW = q.get("preview") === "1";
const main = document.getElementById("main"), top = document.getElementById("kitname"), sayBtn = document.getElementById("say");
let S = null, round = null, screen = 0, answers = {}, timer = null;
const store = () => "intake:" + (PREVIEW ? "preview:" : "") + S.kit.id + ":" + round.id;

async function call(path, opts) {
  const r = await fetch(path, opts); let o = {}; try { o = await r.json(); } catch {}
  if (!r.ok) throw new Error(o.error || "Something went wrong. Your answers are still on this device.");
  return o;
}
async function load() {
  if (!KEY && !PREVIEW) return fail("This link is not complete. Please use the full link you were sent.");
  try { S = await call("/api/client?" + (PREVIEW ? "preview=1" : "k=" + encodeURIComponent(KEY))); }
  catch (e) { return fail(e.message); }
  top.textContent = S.kit.name; document.title = S.kit.name;
  if (!S.rounds.length) return fail("There is nothing to answer yet. " + S.kit.owner + " will send you a link when the first round is ready.");
  pick(S.rounds[S.rounds.length - 1].id);
}
function fail(msg) { main.replaceChildren(el("h1", {tabIndex:-1, text:"Hello"}), el("p", {text:msg})); }

function pick(id) {
  round = S.rounds.find(r => r.id === id); screen = 0;
  const server = S.saved[id] || {}, local = JSON.parse(localStorage.getItem(store()) || "null");
  /* Use whichever copy is newer: this device, or the server. */
  answers = local && (!server.updated || local.updated > server.updated) ? local.answers : (server.answers || {});
  draw();
}
const sections = () => round.sections;
const last = () => sections().length + 1;      // 0 = welcome, 1..n = sections, n+1 = review and send
const sent = () => (S.saved[round.id] || {}).sent;

function remember() {
  localStorage.setItem(store(), JSON.stringify({updated:new Date().toISOString(), answers}));
  clearTimeout(timer); timer = setTimeout(() => save(false), 2500);
}
async function save(send) {
  clearTimeout(timer);
  const st = document.getElementById("status");
  if (PREVIEW) { if (st) st.textContent = "Preview: answers stay on this device only."; return true; }
  try {
    const o = await call("/api/save", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({k:KEY, round:round.id, answers, send})});
    S.saved[round.id] = {...(S.saved[round.id] || {}), answers, updated:o.saved, sent:o.sent || sent()};
    if (st) st.textContent = "Saved " + when(o.saved) + ".";
    return true;
  } catch (e) { if (st) st.textContent = e.message; if (send) throw e; return false; }
}

/* ---- questions ---- */
function field(qn) {
  const id = "q_" + qn.id, help = qn.help ? el("p", {className:"help", id:id + "_h", text:qn.help}) : null;
  const star = qn.required ? el("span", {className:"req", text:" (needed)"}) : null;
  const set = v => { if (v === "" || v == null || (Array.isArray(v) && !v.length)) delete answers[qn.id]; else answers[qn.id] = v; remember(); };
  if (qn.type === "text" || qn.type === "number" || qn.type === "longtext") {
    const input = el(qn.type === "longtext" ? "textarea" : "input", {id, value:answers[qn.id] || "", "aria-describedby":help && id + "_h", inputMode:qn.type === "number" ? "numeric" : null, required:qn.required, oninput:e => set(e.target.value)});
    if (qn.type !== "longtext") input.type = "text";
    return el("div", {}, el("label", {htmlFor:id}, qn.label, star), help, input);
  }
  const multi = qn.type === "multi", cur = () => multi ? (answers[qn.id] || []) : answers[qn.id];
  const other = qn.options.includes("Other") ? el("input", {type:"text", className:"other", "aria-label":qn.label + ": other, please say", placeholder:"Please say", value:answers[qn.id + "__other"] || "", oninput:e => { if (e.target.value) answers[qn.id + "__other"] = e.target.value; else delete answers[qn.id + "__other"]; remember(); }}) : null;
  const boxes = [];
  const sync = () => {
    const c = cur();
    if (qn.max) boxes.forEach(b => b.disabled = !b.checked && c.length >= qn.max);
    if (other) other.hidden = !(multi ? c.includes("Other") : c === "Other");
  };
  const opts = qn.options.map(o => {
    const b = el("input", {type:multi ? "checkbox" : "radio", name:id, value:o, checked:multi ? cur().includes(o) : cur() === o,
      onchange:() => { set(multi ? boxes.filter(x => x.checked).map(x => x.value) : o); sync(); }});
    boxes.push(b);
    return el("label", {className:"opt"}, b, el("span", {text:o}));
  });
  const fs = el("fieldset", {"aria-describedby":help && id + "_h"}, el("legend", {}, qn.label, star), help, opts, other);
  sync(); return fs;
}

/* ---- screens ---- */
function nav() {
  return el("div", {className:"row"},
    screen > 0 ? el("button", {type:"button", text:"Back", onclick:() => go(screen - 1)}) : null,
    screen < last() ? el("button", {type:"button", className:"main", text:screen === 0 ? (Object.keys(answers).length ? "Continue" : "Start") : "Save and continue", onclick:() => go(screen + 1)}) : null);
}
let moving = false;
async function go(n) {
  if (moving) return; moving = true;
  main.querySelectorAll(".row button").forEach(b => b.disabled = true);
  try { if (screen > 0 && screen < last()) await save(false); screen = n; draw(); } finally { moving = false; }
}
function textOf(node) { return node.innerText.replace(/\n{2,}/g, "\n"); }

function draw() {
  const body = [];
  if (S.rounds.length > 1) body.push(el("p", {className:"small"}, "Rounds: ", S.rounds.map((r, i) => [i ? " · " : "", r.id === round.id ? el("strong", {text:r.title}) : el("button", {type:"button", className:"link", text:r.title, onclick:() => pick(r.id)})])));
  if (PREVIEW) body.push(el("div", {className:"note"}, el("p", {}, el("strong", {text:"Preview for the owner. "}), "This shows every round, published or not. Nothing you type here is sent.")));
  const n = sections().length;
  if (screen > 0) body.push(el("p", {className:"step", text:screen <= n ? "Step " + screen + " of " + n : "Last step"}), el("progress", {max:n + 1, value:screen, "aria-label":"Progress"}));
  if (screen === 0) {
    body.push(el("h1", {tabIndex:-1, text:round.title}));
    if (round.response) body.push(el("div", {className:"reply"}, el("h2", {text:"Reply from " + S.kit.owner}), [].concat(round.response).map(p => el("p", {text:p}))));
    body.push([].concat(round.intro || []).map(p => el("p", {text:p})));
    if (round.minutes) body.push(el("p", {className:"small", text:"About " + round.minutes + " minutes. " + n + " short steps."}));
    if (sent()) body.push(el("div", {className:"note"}, el("p", {text:"You sent this round on " + when(sent()) + ". You can still change your answers and send again."})));
  } else if (screen <= n) {
    const s = sections()[screen - 1];
    body.push(el("h1", {tabIndex:-1, text:s.title}));
    if (s.intro) body.push(el("p", {text:s.intro}));
    if ((s.links || []).length) body.push(el("ul", {}, s.links.map(l => el("li", {}, el("a", {href:l.url, target:"_blank", rel:"noopener noreferrer", text:l.text})))));
    body.push((s.mockups || []).map(sketch));
    body.push((s.questions || []).map(field));
  } else body.push(review());
  body.push(el("p", {className:"status", id:"status", role:"status"}), nav());
  if (S.kit.disclaimer) body.push(el("p", {className:"small", text:S.kit.disclaimer}));
  main.replaceChildren(...body.flat());
  main.querySelector("h1").focus(); window.scrollTo(0, 0);
}

function review() {
  const all = sections().flatMap(s => s.questions || []), miss = all.filter(qn => qn.required && !(qn.id in answers));
  const show = qn => { const v = answers[qn.id], o = answers[qn.id + "__other"]; return v == null ? null : [].concat(v).map(x => x === "Other" && o ? "Other: " + o : x).join(", "); };
  const list = el("dl", {className:"review"}, sections().map((s, i) => (s.questions || []).map(qn => [el("dt", {text:qn.label}), el("dd", {}, show(qn) ?? el("span", {className:"empty", text:"Skipped"}), " ", el("button", {type:"button", className:"link", text:"Change", "aria-label":"Change: " + qn.label, onclick:() => go(i + 1)}))])));
  const btn = el("button", {type:"button", className:"main", text:sent() ? "Send again to " + S.kit.owner : "Send to " + S.kit.owner, disabled:miss.length > 0 || PREVIEW,
    onclick:async () => {
      btn.disabled = true;
      try { await save(true); thanks(); } catch (e) { btn.disabled = false; }
    }});
  return [el("h1", {tabIndex:-1, text:"Check and send"}),
    el("p", {text:"Here is everything you answered. Skipped questions are fine. When you're ready, tap Send. Only " + S.kit.owner + " will see it."}),
    miss.length ? el("div", {className:"warn"}, el("p", {text:"Please answer these first: " + miss.map(x => x.label).join("; ") + "."})) : null,
    list, el("div", {className:"row"}, btn)];
}
function thanks() {
  main.replaceChildren(el("h1", {tabIndex:-1, text:"Thank you. Your answers were sent."}),
    el("p", {text:S.kit.owner + " will read them and reply. The reply and any next questions will appear at this same link."}),
    el("p", {text:"You can close this page now."}),
    el("div", {className:"row"}, el("button", {type:"button", text:"Look at my answers again", onclick:() => go(last())})));
  main.querySelector("h1").focus();
}

if (canSpeak()) { sayBtn.hidden = false; sayBtn.onclick = () => speak(textOf(main), sayBtn); }
load();

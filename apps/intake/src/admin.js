/* The owner's dashboard: the client's link, every round, what was saved and sent. No topic words. */
import { el, when } from "./ui.js";

const main = document.getElementById("main"), out = document.getElementById("out");
async function call(path, opts) {
  const r = await fetch(path, opts); let o = {}; try { o = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(o.error || "Something went wrong."); e.status = r.status; throw e; }
  return o;
}
const post = (p, b) => call(p, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(b || {})});

function signIn(msg) {
  out.hidden = true;
  const pw = el("input", {type:"password", id:"pw", autocomplete:"current-password"}), err = el("p", {className:"warn", role:"alert", text:msg || ""});
  const form = el("form", {onsubmit:async e => {
    e.preventDefault(); err.textContent = "";
    try { await post("/api/login", {password:pw.value}); load(); } catch (x) { err.textContent = x.message; }
  }}, el("label", {htmlFor:"pw", text:"Password"}), pw, err, el("div", {className:"row"}, el("button", {className:"main", text:"Sign in"})));
  main.replaceChildren(el("h1", {text:"Sign in"}), form); pw.focus();
}

function answerList(r, a) {
  return el("dl", {className:"review"}, r.sections.map(s => [el("dt", {}, el("span", {className:"small", text:s.title.toUpperCase()})), (s.questions || []).map(q => {
    const v = a[q.id], o = a[q.id + "__other"];
    return [el("dt", {text:q.label}), el("dd", {}, v == null ? el("span", {className:"empty", text:"Skipped"}) : [].concat(v).map(x => x === "Other" && o ? "Other: " + o : x).join(", "))];
  })]));
}

async function load() {
  let D; try { D = await call("/api/admin"); } catch (e) { return e.status === 401 ? signIn() : main.replaceChildren(el("h1", {text:"Problem"}), el("p", {text:e.message})); }
  out.hidden = false;
  const link = location.origin + D.link, copied = el("span", {className:"status", role:"status"});
  const parts = [
    el("h1", {text:D.kit.name}),
    el("p", {text:"Client: " + D.kit.client.contact + ". Kit version " + D.kit.version + ", built " + when(D.built) + "."}),
    el("h2", {text:"The client's private link"}),
    el("p", {text:"Send only this link. Anyone who has it can answer as the client. Changing your password changes the link."}),
    el("p", {className:"link-box", text:link}),
    el("div", {className:"row"},
      el("button", {type:"button", className:"main", text:"Copy link", onclick:async () => { try { await navigator.clipboard.writeText(link); copied.textContent = "Copied."; } catch { copied.textContent = "Copy did not work. Select the link and copy it."; } }}),
      el("a", {href:"/?preview=1", target:"_blank", rel:"noopener", text:"Preview every round, as the client sees it"}), copied),
  ];
  for (const r of D.rounds) {
    const s = D.saved[r.id], sends = D.sends.filter(x => x.round === r.id);
    parts.push(el("section", {},
      el("h2", {text:r.title}),
      el("p", {}, el("strong", {text:r.published ? "Published" : "Not published"}), r.published ? " · approved by " + r.approvedBy : " · the client cannot see this round yet"),
      el("p", {text:s ? "Last saved " + when(s.updated) + (s.sent ? ". Last sent " + when(s.sent) + "." : ". Not sent yet.") : "No answers yet."}),
      sends.length ? el("p", {text:"Sent " + sends.length + " time" + (sends.length > 1 ? "s" : "") + ": " + sends.map(x => when(x.added)).join("; ") + "."}) : null,
      s ? el("details", {}, el("summary", {text:"Show the latest answers"}), answerList(r, s.answers)) : null));
  }
  const blob = new Blob([JSON.stringify(D, null, 2)], {type:"application/json"});
  parts.push(el("section", {}, el("h2", {text:"Keep a copy"}), el("p", {}, el("a", {href:URL.createObjectURL(blob), download:D.kit.id + "-answers.json", text:"Download everything (JSON)"}))));
  main.replaceChildren(...parts);
}
out.onclick = async () => { await post("/api/logout"); signIn("You are signed out."); };
load();

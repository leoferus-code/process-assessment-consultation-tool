/* Small shared helpers: build elements safely, draw sample screens, read aloud. No topic words. */
export function el(tag, attrs = {}, ...kids) {
  const e = tag === "svg" || attrs.svg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false || k === "svg") continue;
    if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && !(e instanceof SVGElement) && k !== "list") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
const svg = (tag, attrs = {}, ...kids) => el(tag, {...attrs, svg:true}, ...kids);

/* ---- sample screens ---- */
function phone(m) {
  return el("div", {className:"phone", role:"img", "aria-label":"Sample phone screen. " + (m.role || "") + ". " + m.question + " Options: " + (m.options || []).join(", ") + "."},
    el("div", {className:"bar"}),
    el("p", {className:"step", text:(m.role ? m.role + " · " : "") + (m.step || "")}),
    el("p", {className:"q", text:m.question}),
    (m.options || []).map(o => el("div", {className:"o", text:o})),
    el("div", {className:"send", text:"Next"}));
}
function chart(m) {
  const v = m.values, n = v.length, max = Math.max(...v) * 1.1, W = 640, H = 300, L = 52, B = 40, bw = (W - L) / n;
  const total = v.reduce((a, b) => a + b, 0), hi = m.highlightLast || 0, last = v.slice(n - hi).reduce((a, b) => a + b, 0);
  const avg = total / n, y = x => H - B - (x / max) * (H - B - 8);
  const share = total ? Math.round(last / total * 100) : 0;
  const label = "Sample bar chart of " + (m.unit || "values") + " for each of " + n + " working days. " + (hi ? "The last " + hi + " days hold " + share + "% of the total. " : "") + "Highest day: " + Math.max(...v) + ". Lowest day: " + Math.min(...v) + ".";
  return el("div", {className:"chart"},
    svg("svg", {viewBox:`0 0 ${W} ${H}`, role:"img", "aria-label":label},
      [0, .5, 1].map(f => svg("text", {x:0, y:y(max / 1.1 * f) + 7, text:String(Math.round(max / 1.1 * f))})),
      v.map((x, i) => svg("rect", {class:"b" + (i >= n - hi ? " hi" : ""), x:L + i * bw + 2, y:y(x), width:bw - 4, height:H - B - y(x), rx:2})),
      svg("line", {class:"avg", x1:L, x2:W, y1:y(avg), y2:y(avg)}),
      [1, Math.ceil(n / 2), n].map((d, i) => svg("text", {x:i === 2 ? W : L + (d - 1) * bw, "text-anchor":i === 2 ? "end" : "start", y:H - 8, text:"Day " + d}))),
    hi ? el("p", {className:"small", text:"Red bars: the last " + hi + " working days (" + share + "% of the month). Dashed line: an even month."}) : null);
}
function report(m) {
  return el("ul", {className:"rep"}, (m.items || []).map(i => el("li", {},
    el("span", {className:"bx on " + i.color, text:i.color}),
    el("div", {}, el("p", {}, el("strong", {text:i.label})), i.detail ? el("p", {text:i.detail}) : null, i.fix ? el("p", {className:"fix", text:"Fix to try: " + i.fix}) : null))));
}
export function sketch(m) {
  const draw = {phone, chart, report}[m.kind];
  return el("figure", {className:"sketch"},
    el("h3", {}, m.title || "", el("span", {className:"tag", text:"Made-up example"})),
    m.caption ? el("p", {className:"small", text:m.caption}) : null,
    draw ? draw(m) : el("p", {className:"empty", text:"This sketch cannot be shown."}));
}

/* ---- read aloud (uses the device's own voice; nothing is sent anywhere) ---- */
export const canSpeak = () => "speechSynthesis" in window;
export function speak(text, btn) {
  const s = window.speechSynthesis;
  if (s.speaking) { s.cancel(); if (btn) btn.textContent = "Read this page aloud"; return; }
  const u = new SpeechSynthesisUtterance(text); u.rate = .95;
  u.onend = u.onerror = () => { if (btn) btn.textContent = "Read this page aloud"; };
  if (btn) btn.textContent = "Stop reading";
  s.speak(u);
}

export const when = iso => iso ? new Date(iso).toLocaleString([], {dateStyle:"medium", timeStyle:"short"}) : "";

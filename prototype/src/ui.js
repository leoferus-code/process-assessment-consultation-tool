// Small building blocks every screen shares.
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const list = (items, cls = "") => `<ul class="${cls}">${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
export const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const card = (title, body, cls = "") => `<section class="card ${cls}">${title ? `<h2>${title}</h2>` : ""}${body}</section>`;
export const quiet = text => `<p class="quiet">${text}</p>`;
export const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
export const copyOf = v => JSON.parse(JSON.stringify(v));

// A button that runs an action. on: true or false makes it a switch.
export const btn = (label, act, arg = "", { main, on, cls = "" } = {}) =>
  `<button type="button" class="button ${main ? "main" : ""} ${on ? "on" : ""} ${cls}" data-act="${act}" data-arg="${esc(arg)}" ${on === undefined ? "" : `aria-pressed="${Boolean(on)}"`}>${on ? "✓ " : ""}${label}</button>`;
export const row = (...buttons) => `<div class="moves">${buttons.join("")}</div>`;
// A large card that acts as a choice.
export const option = (title, more, act, arg, on) =>
  `<button type="button" class="card option ${on ? "picked" : ""}" aria-pressed="${Boolean(on)}" data-act="${act}" data-arg="${esc(arg)}"><span class="title">${on ? "✓ " : ""}${title}</span>${more ? `<span class="quiet">${more}</span>` : ""}</button>`;
export const text = (id, label, value, act, arg = "", { hint = "", long, readonly } = {}) => `<label class="field" for="${id}">${label}${long
  ? `<textarea id="${id}" rows="2" placeholder="${esc(hint)}" data-in="${act}" data-arg="${esc(arg)}" ${readonly ? "readonly" : ""}>${esc(value)}</textarea>`
  : `<input id="${id}" value="${esc(value)}" placeholder="${esc(hint)}" data-in="${act}" data-arg="${esc(arg)}" autocomplete="off" ${readonly ? "readonly" : ""}>`}</label>`;
export const pickList = (id, label, options, value, act, arg = "") => `<label class="field" for="${id}">${label}<select id="${id}" data-in="${act}" data-arg="${esc(arg)}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
export const dateIn = (id, label, value, act, arg = "", readonly) => `<label class="field" for="${id}">${label}<input type="date" id="${id}" value="${esc(value)}" data-in="${act}" data-arg="${esc(arg)}" ${readonly ? "readonly" : ""}></label>`;
export const isDate = v => /^\d{4}-\d\d-\d\d$/.test(v || "");
export const niceDate = v => (isDate(v) ? new Date(v + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : v || "");
export const face = name => `<span class="face" aria-hidden="true">${esc(name.split(" ").filter((_, i, a) => !i || i === a.length - 1).map(w => w[0]).join("").toUpperCase())}</span>`;
// Good, watch or bad for one rating or an average, from the template's own standard.
export function toneOf(t, points) {
  const from = (t.rules || []).find(r => r.kind === "band" && (r.appliesTo || []).includes("item"))?.bands[0].from ?? 3;
  return points === null || points === undefined ? "none" : points >= from ? "good" : points >= from - 1 ? "watch" : "bad";
}
export const TONE_WORDS = { good: "Meets or exceeds", watch: "Needs coaching", bad: "Low", none: "No rating" };
// Status is never color alone: always a sign and a word.
export const status = (kind, words) => `<strong class="status-${kind}">${{ good: "✓", watch: "!", bad: "✕", none: "–" }[kind]} ${words}</strong>`;
export const bar = (label, value, { shown = `${Math.round(value)}%`, max = 100, hot } = {}) =>
  `<div class="barline ${hot ? "hot" : ""}"><span>${label}</span><span class="track" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, (100 * value) / max))}%"></i></span><strong>${shown}</strong></div>`;
export const whenText = w => (!w.amount ? "Today" : `In ${w.amount} ${w.amount === 1 ? w.unit.replace(/s$/, "") : w.unit}`);

/* Shared rules for intake rounds. Used by the build (to refuse a broken round)
   and by the server (to clean what a client sends). Contains no topic words. */

export const TYPES = ["text", "longtext", "number", "choice", "multi"];
export const MOCKUPS = ["phone", "chart", "report"];
export const COLORS = ["Green", "Yellow", "Red"];
export const MAX_TEXT = 4000;

/* Returns a list of plain-language problems. An empty list means the round is fine. */
export function checkRound(r, file = "a round") {
  const bad = [], at = s => bad.push(file + ": " + s);
  if (!r || typeof r !== "object") return [file + ": this is not a round."];
  if (!/^[a-z0-9-]+$/.test(r.id || "")) at("the round needs an id made of small letters, numbers and dashes.");
  if (!r.title) at("the round needs a title.");
  if (typeof r.published !== "boolean") at("\"published\" must be true or false.");
  if (r.published && !r.approvedBy) at("a published round must say who approved it (approvedBy).");
  if (!Array.isArray(r.sections) || !r.sections.length) { at("the round needs at least one section."); return bad; }
  const ids = new Set(), sids = new Set();
  for (const s of r.sections) {
    const where = "section \"" + (s.id || "?") + "\"";
    if (!s.id || sids.has(s.id)) at(where + " needs its own id."); sids.add(s.id);
    if (!s.title) at(where + " needs a title.");
    for (const m of s.mockups || []) {
      if (!MOCKUPS.includes(m.kind)) at(where + ": sketch \"" + m.id + "\" has an unknown kind. Use one of: " + MOCKUPS.join(", ") + ".");
      if (m.kind === "chart" && (!Array.isArray(m.values) || m.values.some(v => typeof v !== "number"))) at(where + ": chart \"" + m.id + "\" needs a list of numbers.");
      if (m.kind === "report" && (m.items || []).some(i => !COLORS.includes(i.color))) at(where + ": report \"" + m.id + "\" has a color that is not Green, Yellow or Red.");
      if (m.kind === "phone" && !m.question) at(where + ": phone sketch \"" + m.id + "\" needs a question.");
    }
    if (!(s.questions || []).length && !(s.mockups || []).length) at(where + " has no questions and no sketches.");
    for (const l of s.links || []) if (!l || !l.text || !/^https:\/\/[^\s"<>]+$/.test(l.url || "")) at(where + ": each link needs words (text) and a web address that starts with https://.");
    for (const q of s.questions || []) {
      const qw = where + ", question \"" + (q.id || "?") + "\"";
      if (!/^[a-z0-9_]+$/.test(q.id || "")) at(qw + ": the id must be small letters, numbers and underscores.");
      if (ids.has(q.id)) at(qw + ": this id is used twice."); ids.add(q.id);
      if (!TYPES.includes(q.type)) at(qw + ": unknown type. Use one of: " + TYPES.join(", ") + ".");
      if (!q.label) at(qw + ": the question needs words (label).");
      if ((q.type === "choice" || q.type === "multi") && (!Array.isArray(q.options) || q.options.length < 2)) at(qw + ": needs at least 2 options.");
      if (q.options && new Set(q.options).size !== q.options.length) at(qw + ": an option is listed twice.");
      if (q.max != null && (q.type !== "multi" || !(q.max >= 1))) at(qw + ": \"max\" only works on a multi question, and must be 1 or more.");
    }
  }
  return bad;
}

export const questions = r => r.sections.flatMap(s => s.questions || []);
const hasOther = q => (q.options || []).includes("Other");

/* Keeps only known answers in the right shape. Unknown keys are dropped. */
export function cleanAnswers(r, a) {
  const out = {};
  if (!a || typeof a !== "object" || Array.isArray(a)) return out;
  const txt = v => typeof v === "string" ? v.slice(0, MAX_TEXT) : typeof v === "number" && isFinite(v) ? String(v) : null;
  for (const q of questions(r)) {
    const v = a[q.id];
    if (q.type === "choice") { if (q.options.includes(v)) out[q.id] = v; }
    else if (q.type === "multi") {
      if (Array.isArray(v)) { const pick = q.options.filter(o => v.includes(o)); if (pick.length) out[q.id] = q.max ? pick.slice(0, q.max) : pick; }
    } else { const t = txt(v); if (t != null && t.trim() !== "") out[q.id] = t; }
    if (hasOther(q)) { const t = txt(a[q.id + "__other"]); if (t && t.trim()) out[q.id + "__other"] = t; }
  }
  return out;
}

export const missingRequired = (r, a) => questions(r).filter(q => q.required && !(q.id in a));

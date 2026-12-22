// Projects that ask the same questions in several places. A "unit" is one place; the template says what to call it.
// Also what one person sees about their own form. A project with a single place never shows a picker.
import { scoreOne, officialOf, levelRule, latestOf } from "./logic.js";
import { esc, list, card, quiet, upper, status, bar, pickList, count } from "./ui.js";

export const contentOf = (t, type) => (t.content || []).filter(c => c.type === type);
export const unitsOf = kit => kit.demo?.units || [];
export const unitNow = kit => unitsOf(kit).find(u => u.id === kit.ui?.unit) || unitsOf(kit)[0] || null;
// The first place holds the sample's main answers.
export const answersIn = (kit, unit = unitNow(kit)) => {
  const first = unitsOf(kit)[0], sent = kit.sentIn || [];
  return unit ? [...(unit === first ? kit.demo.responses || [] : unit.responses || []), ...sent.filter(r => (r.unit || first.id) === unit.id)] : [...(kit.demo?.responses || []), ...sent];
};
export const unitWord = kit => kit.template.terms?.unit || "place";
export const unitPick = kit => (unitsOf(kit).length > 1 ? pickList("unit", `Which ${esc(unitWord(kit))}?`, unitsOf(kit).map(u => [u.id, u.name]), unitNow(kit).id, "unit") : "");
export function openUnit(kit, id) {
  const { ui } = kit, plans = (ui.plans ||= {}), from = unitNow(kit).id;
  if (from === id) return;
  plans[from] = ui.plan; ui.plan = plans[id]; ui.unit = id; ui.compare = null;
}

// A level's sign comes from its place in the template's list: best, worst, or in between.
export function levelChip(kit, level, rule = levelRule(kit)) {
  const order = rule.bands.map(b => b.band), i = order.indexOf(level);
  return level ? status(i === 0 ? "good" : i === order.length - 1 ? "bad" : "watch", esc(upper(level))) : status("none", "No score");
}
export const headlineFor = (t, level) => contentOf(t, "headline").find(c => c.forLevel === level);
// Said only when a limit really changed the level.
export const heldBack = s => (s.reasons.some(r => r.changed) ? s.reasons : []).map(r => `<p><strong>${r.changed ? "Held back." : "Also noted."}</strong> ${esc(r.explain)} (${esc(r.because.join(", "))})</p>`).join("");
export const measuredBars = (t, items) => items.map(x => `${bar(esc(x.name), x.score)}<p>${levelChip(t, x.level)}</p>`).join("");
export const fixList = (t, s) => { const top = (t.rules.find(r => r.kind === "sort") || {}).keepTop || 5; return s.fixes.length ? `<ol>${s.fixes.slice(0, top).map(f => `<li>${esc(f.text)} <span class="quiet">Source: question ${esc(f.id)}${f.mustHave ? ", a must-have" : ""}</span></li>`).join("")}</ol>` : "<p>Nothing to fix. Keep checking.</p>"; };
// The lowest section, or every section that ties for lowest.
export function biggestGap(s) { const low = Math.min(...s.sections.map(x => x.score)); return low >= 100 - 1e-9 ? [] : s.sections.filter(x => x.score <= low + 1e-9).map(x => x.name); }
export const numberLine = (c, r) => { const v = r.numbers?.[c.id]; return v?.amount && v.source !== c.sources.at(-1) ? `${v.amount} ${v.unit || c.units[0]}${v.source ? ` (${v.source.toLowerCase()})` : ""}` : v?.source || "Not given"; };

// The official form now, and the one before it from the same role.
export function officialPair(kit, all = answersIn(kit)) {
  const t = kit.template, done = all.filter(r => scoreOne(t, r.answers, r.stage).complete), official = officialOf(t, done);
  const before = official && officialOf(t, done.filter(r => r !== official && r.date < official.date && (!official.person || r.person === official.person)));
  return { official, before, score: official && scoreOne(t, official.answers, official.stage), earlier: before && scoreOne(t, before.answers, before.stage), people: latestOf(done) };
}
export function changeText(pair) {
  if (!pair.earlier) return "First check";
  const d = Math.round(pair.score.overall) - Math.round(pair.earlier.overall);
  return d ? `${d > 0 ? "Up" : "Down"} ${count(Math.abs(d), "point")}` : "No change";
}

// Shown right after someone sends a scored form. It is about their own answers only.
export function ownResult(kit, r) {
  const t = kit.template;
  if (!levelRule(t)) return "";
  const s = scoreOne(t, r.answers, r.stage), official = (t.rules || []).find(x => x.kind === "select")?.from.role, role = t.organization.roles.find(x => x.id === official);
  if (!s.complete) return card("No score yet", `<p>${count(s.missing.length, "question")} had no answer: ${esc(s.missing.join(", "))}. A score needs every question. "Not sure" is a fine answer.</p>`);
  const head = headlineFor(t, s.level);
  return `${card("Your result", `<p class="number">${Math.round(s.overall)} ${levelChip(t, s.level)}</p>${head ? `<p><strong>${esc(head.label)}.</strong> ${esc(head.text)}</p>` : ""}${heldBack(s)}
      <p>${r.role === official ? "This is the official result." : role ? `This is your view. The official score comes from the ${esc(role.label)}'s answers.` : ""}</p>`)}
    ${card("Fix these first", fixList(t, s))}
    <details class="card"><summary><span class="title">Your score by section and team</span></summary><h3>Sections</h3>${s.sections.map(x => bar(esc(x.name), x.score)).join("")}<h3>Each team's work</h3>${measuredBars(t, s.teams)}${s.meters.length ? `<h3>Also measured</h3>${measuredBars(t, s.meters)}` : ""}</details>
    ${t.identity.disclaimer ? quiet(esc(t.identity.disclaimer)) : ""}`;
}
export const unitInputs = { unit(ctx, _, id) { openUnit(ctx.kit, id); return "draw"; } };

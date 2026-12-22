// Discover, for projects where two sides look at the same thing.
import { compare, orderOf, byUrgency, describe, programCoverage, suppress, groupMinimum, canOpen, scaleOf, countCards } from "./logic.js";
import { esc, list, count, card, quiet, upper, btn, row, option, text, pickList, status, bar, copyOf, dateIn, isDate, niceDate, face, toneOf, TONE_WORDS } from "./ui.js";
import { tiles, askCard } from "./collect.js";

const sidesOf = kit => kit.template.organization.perspectives;
const program = kit => kit.collections.filter(c => c.details);
export const subjects = kit => [...(kit.live?.submissions.length ? [kit.live] : []), ...program(kit), ...kit.collections.filter(c => c.id === kit.demo?.worked)];
const nameOf = (kit, c) => (c.name ? c.name : c.details ? `${upper(kit.template.terms?.subject || "person")} ${c.label.replace(/^\D+/, "") || c.label}` : c.subject || c.label);
const resultOf = (kit, c) => compare(kit.template, c);
const points = n => count(n, "point");

export function reasonText(entry) {
  if (!entry) return "";
  const said = Object.values(entry.answers).filter(n => n !== null);
  const words = [entry.item.critical ? `critical, rated ${Math.min(...said)}` : "", entry.gap ? `${points(entry.gap)} apart` : ""].filter(Boolean);
  return upper(words.join(", ") || `both rated it ${said[0]}`);
}
const urgent = entry => (entry.tier === 1 ? "bad" : entry.tier <= 3 ? "watch" : "none");

// ---------- Who may open what (simulated) ----------

export function mayOpen(kit, role, view) {
  const rule = kit.demo?.views?.roles.find(r => r.role === role);
  return role === "owner" || !kit.demo?.views ? true : Boolean(rule?.opens.includes(view) || (kit.ui?.permission && rule?.withPermission?.includes(view)));
}
export const startFor = (kit, role) => { const r = kit.demo?.views?.roles.find(x => x.role === role); return r?.start || r?.opens[0]; };
const onlyReleased = (kit, role) => Boolean(kit.demo?.views?.roles.find(r => r.role === role)?.onlyReleased);
const ownOnly = (kit, role) => kit.demo?.views?.roles.find(r => r.role === role)?.own;
const canRelease = (kit, role) => role === "owner" || role === kit.template.collection?.release?.by;

// ---------- Who to talk to first ----------

// ---------- The numbers behind the overview ----------

const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const one = v => (v === null ? "–" : v.toFixed(1));
const allOf = kit => program(kit).map(c => ({ c, r: resultOf(kit, c) }));
const placeKey = kit => Object.keys(program(kit)[0]?.groups || {})[0];
const shownIn = (kit, all) => all.filter(x => !kit.ui.place || x.c.groups[placeKey(kit)] === kit.ui.place);
const placeRow = kit => { const key = placeKey(kit), places = [...new Set(program(kit).map(c => c.groups[key]))].sort(); return places.length < 2 ? "" : row(btn(`Every ${esc(key)}`, "place", "", { on: !kit.ui.place }), ...places.map(p => btn(esc(p), "place", p, { on: kit.ui.place === p }))); };

export function numbers(t, all, sides) {
  const { value: high, minus: low } = t.comparison.direction, rated = all.flatMap(x => x.r.rows.map(y => y.points[low])).filter(v => v !== null), pairs = all.flatMap(x => x.r.rows.filter(y => y.paired));
  const lowest = x => x.r.rows.some(y => y.item.critical && [high, low].some(k => toneOf(t, y.points[k]) === "bad")), critical = all.filter(x => x.r.rows.some(y => y.item.critical && (y.points[high] !== null || y.points[low] !== null)));
  return { paired: all.filter(x => x.r.coverage.paired).length, total: all.length, average: mean(rated), ratings: rated.length, apart: mean(pairs.map(y => Math.abs(y.gap))), pairs: pairs.length, urgent: critical.filter(lowest).length, critical: critical.length, side: sides.find(x => x.id === low).label };
}
function numberCards(kit, all) {
  const n = numbers(kit.template, all, sidesOf(kit)), box = (big, line, small) => card("", `<p class="number">${big}</p><p>${line}</p>${quiet(small)}`);
  return `<div class="grid">${box(`${n.paired} of ${n.total}`, `${esc(kit.template.terms?.subjects || "people")} paired: both forms are in`, "They can be compared.")}${box(n.urgent, "need a review right away", `Out of ${n.critical} rated on a critical question.`)}
    ${box(one(n.average), `average, ${esc(n.side.toLowerCase())}`, `${n.ratings} ratings, out of 4.`)}${box(one(n.apart), "points apart, on average", `${n.pairs} pairs of ratings.`)}</div>${quiet("Averages describe the whole program. PACT never uses one to judge a person.")}`;
}
function areaBars(kit, all) {
  const t = kit.template, { value: high, minus: low } = t.comparison.direction, sides = sidesOf(kit), pairs = all.flatMap(x => x.r.rows.filter(y => y.paired));
  const counts = v => ["good", "watch", "bad"].map(k => `<span class="count ${k}" title="${TONE_WORDS[k]}">${v.filter(x => toneOf(t, x) === k).length}</span>`).join("");
  return card("How each area is going", `<p>${status("good", TONE_WORDS.good)} ${status("watch", TONE_WORDS.watch)} ${status("bad", TONE_WORDS.bad)}</p><p>Bars show averages out of 4. The three small numbers count the ratings of each color. Only questions with both ratings count.</p>${(t.sections || []).map(x => { const mine = pairs.filter(p => p.item.section === x.id);
    return `<h3>${esc(x.name)} <span class="quiet">${count(mine.length, "pair")}</span></h3>${[low, high].map(id => { const v = mine.map(p => p.points[id]), m = mean(v); return `<div class="barline four tone-${toneOf(t, m)}"><span>${esc(sides.find(y => y.id === id).label)}</span><span class="track" aria-hidden="true"><i style="width:${(m || 0) * 25}%"></i></span><strong>${one(m)}</strong><span class="counts">${counts(v)}</span></div>`; }).join("")}`; }).join("")}`);
}
const planNote = c => (c.plan?.saved ? `${esc(c.plan.status)}${c.plan.due ? `, look again ${esc(niceDate(c.plan.due))}` : ""}` : "");
function roster(kit, all, role) {
  const t = kit.template, sides = sidesOf(kit), { value: high, minus: low } = t.comparison.direction, chip = v => `<span class="chip ${toneOf(t, v)}">${one(v)}</span>`, ask = kit.demo?.message, helper = canRelease(kit, role);
  return card("Everyone", `<p>Averages are only a quick look. Open a person to see what is behind them.</p><ul class="results">${all.map(({ c, r }) => { const avg = id => mean(r.rows.map(x => x.points[id]).filter(v => v !== null)), out = r.excluded.map(x => x.perspective);
    return `<li class="person">${face(nameOf(kit, c))}<div><strong>${esc(nameOf(kit, c))}</strong><br><span class="quiet">${c.details.map(esc).join(". ")}</span><br>${r.lead ? status(urgent(r.lead), esc(reasonText(r.lead))) : r.urgent.length ? status("bad", "A critical answer already needs review") : status("none", "Waiting")}</div>
      <div>${[low, high].map(id => `${chip(avg(id))} ${esc(sides.find(x => x.id === id).label)}`).join("<br>")}</div>
      <div>${r.coverage.paired} of ${r.coverage.eligible} questions paired<br>${out.length === 0 ? "Both forms sent" : out.length === 2 ? "Neither form sent" : `Only this is sent: ${esc(sides.find(x => !out.includes(x.id)).label.toLowerCase())}`}<br>Plan: ${planNote(c) || (r.lead ? "not saved yet" : "not yet")}</div>
      <div class="moves">${btn("Open", "open-person", c.id)}${helper && out.includes(low) ? btn("Start the observation", "start-form", `${c.id}:${low}`) : ""}${helper && ask && out.includes(ask.side) ? btn("Ask for the form", "ask-person", c.id) : ""}</div></li>`; }).join("")}</ul>`);
}

// ---------- Overview: who to talk to first, then the numbers ----------

export function queueView(ctx) {
  const { kit, state } = ctx, t = kit.template, every = allOf(kit), all = shownIn(kit, every);
  if (!every.length) return card("Nobody to list yet", "<p>People appear here once their forms are in.</p>", "chosen");
  const order = byUrgency(orderOf(t)), ready = all.filter(x => x.r.lead).sort((a, b) => order(a.r.lead, b.r.lead) || all.indexOf(a) - all.indexOf(b)), sides = sidesOf(kit), report = (t.reports || []).find(r => r.type === "work-queue");
  const waiting = all.filter(x => x.r.status === "waiting"), pairs = all.reduce((n, x) => n + x.r.coverage.paired, 0), possible = all.reduce((n, x) => n + x.r.coverage.eligible, 0);
  // The template says what each card counts. What the prototype has no records of, such as invitations, comes from the sample's made-up numbers.
  const tasks = !report || !kit.demo?.queue || kit.ui.place ? [] : countCards(report.cards, { forms: all.flatMap(x => x.c.submissions), leads: ready.map(x => ({ tier: x.r.lead.tier })) })
    .map(c => ({ ...c, count: c.count ?? kit.demo.queue.find(q => q.card === c.id)?.count })).filter(c => c.count !== undefined);
  return `${kit.demo?.tour && !ctx.tour() ? `<section class="card split"><span><strong>New here?</strong> A guided tour follows one person's story in ${kit.demo.tour.length} short steps. Nothing you do in it is kept.</span>${btn("Start the tour", "tour-go", 0)}</section>` : ""}
    ${placeRow(kit)}
    <section class="card chosen"><h2>Talk to these people, in this order</h2><ol class="queue">${ready.map(({ c, r }) => `<li><button type="button" class="line" data-act="person" data-arg="${esc(c.id)}"><strong>${esc(nameOf(kit, c))}</strong><span>${esc(`${r.lead.id} ${r.lead.item.title || r.lead.item.text}`)} <em class="soft">${sides.map(x => `${esc(x.label)} ${r.lead.answers[x.id] ?? "–"}`).join(", ")}</em></span>${status(urgent(r.lead), esc(reasonText(r.lead)))}</button></li>`).join("")}</ol>${ready.length ? "" : "<p>Nobody here needs a talk yet.</p>"}</section>
    ${numberCards(kit, all)}<p>${pairs} of ${possible} questions paired. One pair doesn't mean everything is covered.</p>
    ${areaBars(kit, all)}${roster(kit, all, state.role)}${kit.ui.askingOpen ? askCard(ctx) : ""}
    ${waiting.length ? `<h2 class="big">Not ready to compare</h2><div class="grid">${waiting.map(({ c, r }) => card(esc(nameOf(kit, c)), r.excluded.map(x => `<p>${esc(sides.find(s => s.id === x.perspective).label)}: ${x.reason.toLowerCase()}</p>`).join("") + (r.urgent.length ? `<p>${status("bad", "A critical answer already needs review")}</p>` : ""))).join("")}</div>` : ""}
    ${tasks.length ? `<h2 class="big">Your open tasks</h2><div class="grid">${tasks.map(c => `<div class="card tight"><span class="number">${c.count}</span><span>${esc(c.label)}</span></div>`).join("")}</div>` : ""}
    ${kit.changedAny?.() && !ctx.tour() ? row(btn("Put this sample back to how it started", "reset-sample")) : ""}`;
}

export function firstInList(kit) {
  const order = byUrgency(orderOf(kit.template)), x = program(kit).map(c => ({ c, lead: resultOf(kit, c).lead })).filter(y => y.lead).sort((a, b) => order(a.lead, b.lead))[0];
  return x ? nameOf(kit, x.c) : "";
}

// ---------- Two views side by side ----------

function chosenSubject(ctx) {
  const { kit, state } = ctx, own = ownOnly(kit, state.role), open = subjects(kit).filter(c => (!own || c.id === own || c.id === "live") && (!onlyReleased(kit, state.role) || c.released));
  return { open, c: open.find(c => c.id === kit.ui.person) || open[0] };
}
const picker = (kit, open, c) => pickList("person", "Person", open.map(x => [x.id, nameOf(kit, x)]), c.id, "person");
const notReleased = card("Nothing is released to you yet", "<p>You will see both sides here after they are released. Until then, PACT shows you only your own form.</p>", "chosen");

export function compareView(ctx) {
  const { kit, state } = ctx, t = kit.template, { open, c } = chosenSubject(ctx);
  if (!c) return notReleased;
  const r = resultOf(kit, c), sides = sidesOf(kit), { value, minus } = t.comparison.direction;
  const flagged = r.ranked, extra = r.rows.filter(x => !flagged.some(f => f.id === x.id) && (x.findings.some(f => ["evidence gap", "applicability disagreement"].includes(f.finding)) || x.supportRequests.length)).map(x => x.id);
  const rest = r.rows.filter(x => !flagged.some(f => f.id === x.id) && !extra.includes(x.id));
  const sel = r.rows.find(x => x.id === kit.ui.item) || r.rows.find(x => x.id === (flagged[0]?.id || extra[0])) || r.rows[0], entry = flagged.find(f => f.id === sel.id);
  const notes = id => c.submissions.find(s => s.perspective === id)?.evidence?.[sel.id];
  const side = id => { const s = sides.find(x => x.id === id), raw = sel.raw[id], o = scaleOf(t, sel.item)?.options.find(x => x.value === raw);
    return `<div><span class="soft">${esc(s.label)}</span><strong class="huge">${raw === null ? "–" : esc(raw)}</strong><span>${raw === null ? "No answer" : esc(o?.label)}</span>${sel.item.anchors?.[raw] ? `<small>${esc(sel.item.anchors[raw])}</small>` : ""}<p><strong>${esc(s.evidencePrompt || "Note")}:</strong> ${notes(id) ? esc(notes(id)) : "No note given."}</p></div>`; };
  const pick = (id, words) => { const x = r.rows.find(y => y.id === id); return option(esc(`${id} ${x.item.title || x.item.text}`), words, "item", id, x === sel); };
  const higher = sel.gap ? `${esc(sides.find(s => s.id === (sel.gap > 0 ? value : minus)).label)} is ${points(Math.abs(sel.gap))} higher.` : sel.gap === 0 ? "Both gave the same rating." : "There is no number to compare on one side, so PACT shows no gap.";
  const differ = r.rows.filter(x => x.gap).length, strip = id => { const v = r.rows.map(x => x.points[id]); return `<div><p><strong>${esc(sides.find(x => x.id === id).label)}</strong> ${["good", "watch", "bad"].map(k => status(k, `${v.filter(p => toneOf(t, p) === k).length} ${TONE_WORDS[k].toLowerCase()}`)).join(" ")}</p>${tiles(t, r.rows.map(x => x.item), Object.fromEntries(r.rows.map(x => [x.id, x.raw[id] ?? undefined])), "item", sel.id)}</div>`; };
  const every = `<details class="card"><summary><span class="title">Every question, area by area</span></summary>${(t.sections || [{ id: undefined, name: "" }]).map(q => { const mine = r.rows.filter(x => x.item.section === q.id); return mine.length ? `<h3>${esc(q.name)}</h3>${mine.map(x => `<details class="each"><summary><span class="title">${esc(`${x.id} ${x.item.title || x.item.text}`)}${x.item.critical ? " (critical)" : ""}</span>${[value, minus].map(id => `<span class="chip ${toneOf(t, x.points[id])}">${esc(x.raw[id] ?? "–")}</span>`).join("")}<span>${x.gap === null ? "No gap" : `Gap ${x.gap > 0 ? "+" : ""}${x.gap}`}</span></summary><p>${esc(x.item.text)}</p>${[value, minus].map(id => `<p><strong>${esc(sides.find(y => y.id === id).label)}:</strong> ${esc(c.submissions.find(y => y.perspective === id)?.evidence?.[x.id] || "No note given.")}</p>`).join("")}</details>`).join("")}` : ""; }).join("")}<p class="quiet">The gap is ${esc(sides.find(x => x.id === value).label.toLowerCase())} minus ${esc(sides.find(x => x.id === minus).label.toLowerCase())}.</p></details>`;
  return `<div class="split">${picker(kit, open, c)}<div>${c.released ? status("good", "Released. Both sides can see this.") : status("watch", "Not released. The two sides can't see each other's answers.")}
      ${canRelease(kit, state.role) ? row(btn(c.released ? "Take the release back" : "Release to both sides", "release", c.id, { main: !c.released })) : ""}</div></div>
    ${r.status === "waiting" ? card("Waiting for both sides", r.excluded.map(x => `<p>${esc(sides.find(s => s.id === x.perspective).label)}: ${x.reason.toLowerCase()}</p>`).join("") + (r.urgent.length ? `<p>${status("bad", "A critical answer already needs review")}</p>` : "<p>PACT doesn't show a half-finished comparison.</p>"), "chosen")
    : `${c.details ? quiet(`${c.details.map(esc).join(". ")}. ${esc(niceDate(c.date))}`) : ""}${card("All answers at a glance", `${strip(value)}${strip(minus)}<p><strong>${count(differ, "difference")}</strong> across ${r.coverage.paired} questions with both ratings. Tap a tile to read both sides.</p>`)}<div class="two even"><section><h2>Talk about these, in this order</h2><div class="options">${flagged.slice(0, kit.ui.more ? undefined : 6).map(f => pick(f.id, status(urgent(f), esc(reasonText(f))))).join("") || quiet("Nothing needs a discussion.")}</div>
        ${flagged.length > 6 ? btn(kit.ui.more ? "Show fewer" : `Show ${flagged.length - 6} more`, "more") : ""}
        ${extra.length ? `<h2 class="gap">Also always listed</h2><div class="options">${extra.map(id => { const x = r.rows.find(y => y.id === id); return pick(id, [...x.findings.filter(f => f.finding !== "aligned").map(f => esc(upper(f.finding))), ...(x.supportRequests.length ? ["Asked for help"] : [])].join(". ")); }).join("")}</div>` : ""}
        <details class="card gap"><summary><span class="title">${count(rest.length, "question")} with nothing to discuss</span></summary><div class="options">${rest.map(x => pick(x.id, x.findings.map(f => esc(upper(f.finding))).join(", ") || "No finding")).join("")}</div></details></section>
      <section class="card chosen" id="detail"><h2>${esc(`${sel.id} ${sel.item.title || sel.item.text}`)}</h2><div class="sides">${side(value)}${side(minus)}</div>
        <p><strong>${higher}</strong></p>
        <h3>Why it is ${entry ? "on the list" : "here"}</h3>${list([...(entry ? entry.reasons.map(x => esc(upper(x.why))) : []), ...sel.findings.map(f => esc(upper(f.finding)) + (f.autoAssign === false ? ". Recommended, not assigned" : "")), ...sel.responses.map(x => `${esc(sides.find(s => s.id === x.perspective).label)}: ${esc(x.response)}`)])}
        ${sel.supportRequests.map(q => `<h3>Request for help</h3><p>${esc(upper(q.type))}: ${esc(q.issue || "No details yet")} ${status("watch", esc(upper(q.status || "received")))}</p>`).join("")}
        <p class="soft">Both ratings stay as given. PACT never blends them into one.</p>
        <p><a class="button" href="${ctx.link("discover", "coaching")}">Open the coaching plan</a></p>${entry && mayOpen(kit, state.role, "setup") ? `<p><a class="button" href="${ctx.link("discover", "setup")}">Change what comes first</a></p>` : ""}</section></div>
      ${every}<p class="note">Coverage: ${r.coverage.paired} of ${r.coverage.eligible} questions have a rating from both sides.</p>`}`;
}

// ---------- Coaching ----------

export function coachingView(ctx) {
  const { kit, state } = ctx, t = kit.template, { open, c } = chosenSubject(ctx);
  if (!c) return notReleased;
  const module = (t.modules || []).find(m => m.id.startsWith("coaching") && m.settings), r = resultOf(kit, c), sides = sidesOf(kit), set = module?.settings || {};
  if (r.status === "waiting") return `${picker(kit, open, c)}${card("Coaching starts when both forms are in", "<p>Nothing to talk about yet.</p>", "chosen")}`;
  const talk = ((kit.ui.talk ||= {})[c.id] ||= { ...(kit.demo?.coaching?.[c.id] || {}), factors: [], ending: "" }), lead = r.lead, plan = planOf(kit, c), names = kit.demo?.summary, writes = canRelease(kit, state.role) || sides.some(s => s.role === state.role);
  const endings = [["agree", "We talked, and we agree"], ...(set.acknowledgment?.allowContinuedDisagreement ? [["differ", "We talked, and we still see it differently"]] : []), ["later", "We haven't talked yet"]];
  const wrap = s => { const w = c.submissions.find(x => x.perspective === s.id)?.summary, n = names?.[s.id]; return !n || !w ? "" : card(`From the form: ${esc(s.label.toLowerCase())}`, `<dl>${["keep", "first", "talk"].map(k => `<div><dt>${esc(n[k])}</dt><dd>${esc(w[n[k]] || "Nothing written")}</dd></div>`).join("")}</dl>`); };
  const lock = { readonly: !writes };
  return `${picker(kit, open, c)}
    <div class="grid wide">${card(lead ? esc(`Start with ${lead.id} ${lead.item.title || lead.item.text}`) : "Nothing needs a discussion", `${lead ? `<p>${sides.map(s => `${esc(s.label)}: <strong>${lead.answers[s.id] ?? "no number"}</strong>`).join(". ")}. ${esc(reasonText(lead))}.</p>` : ""}<p>These ratings are kept as given, whatever you decide here.</p>`)}${sides.map(wrap).join("")}</div>
    <section class="card chosen"><h2>${plan.saved ? "Your saved plan" : "A plan to start from"}</h2><p>${plan.saved ? "Change anything, then save again." : "PACT filled this in from the forms. Change anything you like, then save it."}</p>
      <div class="pairs">${text("plan-step", "One step you both agree on", plan.step, "plan-field", "step", { long: true, ...lock })}${text("plan-proof", "How you will know it worked", plan.proof, "plan-field", "proof", { long: true, ...lock })}${text("plan-owner", "Who does it", plan.owner, "plan-field", "owner", lock)}${dateIn("plan-due", "Look again on", plan.due, "plan-field", "due", !writes)}</div>
      ${text("plan-result", "What the next visit showed. Leave it empty until then.", plan.result, "plan-field", "result", { long: true, ...lock })}
      <h3>Where is it now?</h3>${row(...PLAN_STATES.map(([id, label]) => btn(label, "plan-state", id, { on: plan.status === id })))}<p role="status">${plan.miss ? status("watch", plan.miss) : plan.status === "Step done" ? status("watch", "Done, but not proven. It takes a new visit to see if it worked.") : plan.status === "Proven" ? status("good", "A new visit showed that it worked.") : ""}</p>
      ${writes ? row(btn("Save the plan", "plan-save", "", { main: true })) : quiet("You can read this plan, but not change it.")}${plan.saved ? `<p>${status("good", "Saved")}</p>` : ""}</section>
    <h2 class="big">For the talk itself</h2><div class="grid wide">${sides.map(s => { const mine = state.role === "owner" || state.role === s.role;
      return card(`Comments: ${esc(t.organization.roles.find(x => x.id === s.role)?.label || s.label)}`, text(`talk-${s.id}`, mine ? "Only this person writes here" : "You can read this, not change it", talk[s.id], "talk", s.id, { long: true, readonly: !mine })); }).join("")}
      ${set.guidedQuestions ? card("Questions to ask each other", list(set.guidedQuestions.map(esc), "spaced")) : ""}
      ${set.contributingFactors ? card("What might explain it", `<div class="options">${set.contributingFactors.map(x => btn(esc(x), "factor", x, { on: talk.factors.includes(x), cls: "full" })).join("")}</div>`) : ""}
      ${card("How did it end?", `<div class="options">${endings.map(([id, label]) => btn(label, "ending", id, { on: talk.ending === id, cls: "full" })).join("")}</div>${talk.ending === "differ" ? `<p>${status("good", "Recorded")} The talk happened. The disagreement stays on file, and nobody has to change a rating.</p>` : ""}`)}</div>`;
}
// A finished step and a proven result are two different things, so they are two different states.
const PLAN_STATES = [["Planned", "Planned"], ["Started", "Started"], ["Step done", "Step done"], ["Proven", "Proven at a new visit"], ["Needs another visit", "Needs another visit"]];
export function planOf(kit, c) {
  const { minus } = kit.template.comparison.direction, n = kit.demo?.summary?.[minus], w = c.submissions.find(x => x.perspective === minus)?.summary || {};
  return (c.plan ||= { step: (n && w[n.step]) || "", proof: (n && w[n.proof]) || "", owner: c.name || "", due: (n && isDate(w[n.due]) && w[n.due]) || "", result: "", status: "Planned", saved: false });
}

// ---------- History ----------

export function historyView(ctx) {
  const { kit, state } = ctx, h = kit.demo?.history;
  if (!h) return card("No history yet", "<p>History appears after a second round.</p>", "chosen");
  const item = kit.template.items.find(i => i.id === h.item), c = kit.collections.find(x => x.id === h.subject), sides = sidesOf(kit);
  if (onlyReleased(kit, state.role) && !c.released) return notReleased;
  const rounds = h.rounds.map(x => ({ ...x, row: compare(kit.template, { id: x.label, submissions: sides.map(s => ({ perspective: s.id, state: "submitted", answers: { [h.item]: x[s.id] } })) }).rows.find(r => r.id === h.item) }));
  return `<h2 class="big">${esc(nameOf(kit, c))}: ${esc(`${item.id} ${item.title}`)}</h2><p class="lead">Each round keeps both ratings, so you can see each side move.</p>
    <div class="grid">${rounds.map((x, i) => card(esc(x.label), sides.map(s => bar(esc(s.label), x.row.points[s.id] || 0, { max: 4, shown: esc(x.row.raw[s.id]) })).join("") + `<p><strong>${x.row.gap === null ? "No gap shown: nothing was observed." : `${points(Math.abs(x.row.gap))} apart`}</strong></p><p class="quiet">Agreed step: ${esc(x.step)}</p>`, i === rounds.length - 1 ? "chosen" : "")).join("")}</div>
    ${card("In words", `<p>The gap went ${rounds.map(x => (x.row.gap === null ? "not known" : Math.abs(x.row.gap))).join(", then ")}. A smaller gap means the two views are closer. It doesn't mean the work improved. Look at each rating for that.</p>`)}`;
}

// ---------- Totals first ----------

export function totalsView(ctx) {
  const { kit } = ctx, t = kit.template, all = program(kit).map(c => ({ c, r: resultOf(kit, c) })), cover = programCoverage(all.map(x => x.r)), min = groupMinimum(t);
  const tiers = orderOf(t).tiers, ready = all.filter(x => x.r.lead);
  const groupsBy = key => suppress([...new Set(all.map(x => x.c.groups[key]))].sort().map(label => { const g = all.filter(x => x.c.groups[key] === label); return { id: label, label, count: g.length, paired: g.filter(x => x.r.lead).length, first: g.filter(x => x.r.lead?.tier === 1).length }; }), min);
  const keys = Object.keys(all[0]?.c.groups || {}), key = kit.ui.by || keys[0];
  if (!all.length) return card("No totals yet", "<p>Totals appear once forms are in.</p>", "chosen");
  const g = groupsBy(key), seen = shownIn(kit, all), rule = kit.demo?.views?.roles.find(x => x.role === ctx.state.role), place = placeKey(kit);
  const byPlace = suppress([...new Set(all.map(x => x.c.groups[place]))].sort().map(label => { const mine = all.filter(x => x.c.groups[place] === label), n = numbers(t, mine, sidesOf(kit)); return { id: label, label, count: mine.length, n, saved: mine.filter(x => x.c.plan?.saved).length, needed: mine.filter(x => x.r.lead && !x.c.plan?.saved).length }; }), min);
  return `<section class="card chosen"><h2>The whole program</h2><p class="number">${cover.paired} of ${cover.total}</p><p>${esc(t.terms?.subjects || "people")} paired. ${ready.reduce((n, x) => n + x.r.coverage.paired, 0)} of ${all.reduce((n, x) => n + x.r.coverage.eligible, 0)} questions paired.</p></section>
    ${place ? card(`Each ${esc(place)}`, `<ul class="results">${byPlace.groups.map(x => (x.hidden ? `<li><strong>${esc(x.label)}</strong>: hidden, because the group is too small</li>` : `<li class="place"><strong>${esc(x.label)}</strong><span>${status(x.n.paired === x.n.total ? "good" : "watch", `${x.n.paired} of ${x.n.total} paired`)}</span><span><span class="chip ${toneOf(t, x.n.average)}">${one(x.n.average)}</span> average, ${x.n.ratings} ratings</span><span>${status(x.n.urgent ? "bad" : "good", x.n.urgent ? `${x.n.urgent} need a review` : "No critical reviews")}</span><span>${status(x.needed ? "watch" : "good", `${count(x.saved, "plan")} saved, ${x.needed} still needed`)}</span></li>`)).join("")}</ul>`) : ""}
    ${placeRow(kit)}${numberCards(kit, seen)}${areaBars(kit, seen)}
    ${card("What leads each conversation", tiers.map(x => { const n = ready.filter(y => y.r.lead.tier === x.tier).length; return bar(esc(upper(x.label || describe(x.when))), n, { max: ready.length, shown: String(n) }); }).join(""))}
    ${card("By group", `${row(...keys.map(k => btn(esc(upper(k)), "by", k, { on: k === key })))}<ul class="results">${g.groups.map(x => `<li><strong>${esc(x.label)}</strong>: ${x.hidden ? "hidden, because the group is too small" : `${x.paired} of ${x.count} paired, ${x.first} need a review right away`}</li>`).join("")}</ul><p class="quiet">Groups under ${min} people are hidden. When one is hidden, the next smallest is hidden too, so nobody can work it out.</p>`)}
    ${rule?.withPermission ? card("Names", `<p>Totals come first. Seeing one person's page needs permission from the project owner.</p>${row(btn(kit.ui.permission ? "Take the permission away" : "Pretend the owner said yes", "permission", "", { main: !kit.ui.permission }))}`) + (kit.ui.permission ? roster(kit, seen, ctx.state.role) : "") : ctx.state.role === "owner" ? roster(kit, seen, "owner") : ""}`;
}

// ---------- Setup: change what leads, and see the effect first ----------

const leadsWith = (kit, rule) => program(kit).map(c => compare({ ...kit.template, rules: kit.template.rules.map(r => (r.kind === "tier" ? rule : r)) }, c).lead?.id || null);
const reordered = (rule, order) => ({ ...rule, tiers: order.map((n, i) => ({ ...rule.tiers.find(t => t.tier === n), tier: i + 1 })) });
export function setupView(ctx) {
  const { kit } = ctx, rule = (kit.template.rules || []).find(r => r.kind === "tier");
  if (!rule) return card("Nothing to set yet", "<p>This project uses PACT's own order.</p>", "chosen");
  const order = (kit.ui.order ||= rule.tiers.map(t => t.tier)), same = order.every((n, i) => n === rule.tiers[i].tier);
  const now = leadsWith(kit, rule), next = leadsWith(kit, reordered(rule, order)), moved = program(kit).filter((_, i) => now[i] !== next[i]);
  return `<p class="lead">Decide what matters most. Every screen uses this one order, so the list and each person's page always agree.</p>
    <section class="card chosen"><h2>What leads</h2><ol class="levels">${order.map((n, i) => { const t = rule.tiers.find(x => x.tier === n), words = upper(t.label || describe(t.when)); return `<li><span>${esc(words)}</span>${i ? btn(`Move up<span class="sr"> ${esc(words)}</span>`, "level", i) : ""}</li>`; }).join("")}</ol></section>
    ${card("What this would change", same ? "<p>Nothing yet. Move a line up to see the effect before you save it.</p>" : `<p><strong>${count(moved.length, "person starts", "people start")} with something different.</strong></p>${list(moved.map(c => { const i = program(kit).indexOf(c); return `${esc(nameOf(kit, c))}: ${esc(now[i])} becomes ${esc(next[i])}`; }))}${row(btn("Use this order", "order-save", "", { main: true }), btn("Put it back", "order-undo"))}`)}
    ${kit.pristine ? card("Your own order is in use", `<p>Reports already made keep the old order.</p>${row(btn("Go back to the original", "order-reset"))}`) : ""}
    ${card("Every rule, in plain words", list(kit.template.rules.map(r => esc(r.explain)), "spaced"))}`;
}

const goTo = (ctx, id, view) => { Object.assign(ctx.kit.ui, { person: id, item: null, more: false, form: null }); ctx.open("discover", view); return "top"; };
export const compareActs = {
  "open-person": (ctx, id) => goTo(ctx, id, "compare"),
  place(ctx, v) { ctx.kit.ui.place = v; },
  permission(ctx) { ctx.kit.ui.permission = !ctx.kit.ui.permission; },
  "start-form"(ctx, arg) { const [id, key] = arg.split(":"); Object.assign(ctx.kit.ui, { person: id, form: key }); ctx.state.role = sidesOf(ctx.kit).find(s => s.id === key).role; ctx.open("collect", "forms"); return "top"; },
  "ask-person"(ctx, id) { Object.assign(ctx.kit.ui, { person: id, askingOpen: true }); return "ask"; },
  "plan-state"(ctx, v) { const p = planOf(ctx.kit, chosenSubject(ctx).c); p.miss = ""; if (v === "Proven" && !p.result.trim()) { p.miss = "First write what the next visit showed. Finishing the step isn't proof."; return; } p.status = v; p.saved = false; },
  "plan-save"(ctx) { const p = planOf(ctx.kit, chosenSubject(ctx).c); p.miss = ["step", "proof", "owner", "due"].some(k => !p[k].trim()) ? "Fill in the step, the proof, who does it and the date first." : ""; if (!p.miss) p.saved = true; },
  person(ctx, id) { Object.assign(ctx.kit.ui, { person: id, item: null, more: false }); ctx.open("discover", "compare"); return "top"; },
  item(ctx, id) { ctx.kit.ui.item = id; return "detail"; },
  more(ctx) { ctx.kit.ui.more = !ctx.kit.ui.more; },
  release(ctx, id) { const c = subjects(ctx.kit).find(x => x.id === id); if (canRelease(ctx.kit, ctx.state.role)) c.released = !c.released; },
  factor(ctx, x) { const { c } = chosenSubject(ctx), f = ctx.kit.ui.talk[c.id].factors; if (f.includes(x)) f.splice(f.indexOf(x), 1); else f.push(x); },
  ending(ctx, x) { ctx.kit.ui.talk[chosenSubject(ctx).c.id].ending = x; },
  by(ctx, key) { ctx.kit.ui.by = key; },
  level(ctx, i) { const o = ctx.kit.ui.order; i = Number(i); [o[i - 1], o[i]] = [o[i], o[i - 1]]; },
  "order-undo"(ctx) { ctx.kit.ui.order = null; },
  "order-save"(ctx) {
    const { kit } = ctx; kit.pristine ||= copyOf(kit.template.rules);
    kit.template = { ...kit.template, rules: kit.template.rules.map(r => (r.kind === "tier" ? { ...reordered(r, kit.ui.order), explain: "This project's own order. See \"What comes first\" for each level." } : r)) };
    kit.ui.order = null;
  },
  "order-reset"(ctx) { const { kit } = ctx; kit.template = { ...kit.template, rules: kit.pristine }; kit.pristine = null; kit.ui.order = null; },
};
export const compareInputs = {
  "plan-field"(ctx, k, v) { const p = planOf(ctx.kit, chosenSubject(ctx).c); p[k] = v; p.saved = false; },
  talk(ctx, key, v) { ctx.kit.ui.talk[chosenSubject(ctx).c.id][key] = v; },
};

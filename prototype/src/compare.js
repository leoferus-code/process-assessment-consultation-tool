// Discover, for projects where two sides look at the same thing.
import { compare, orderOf, byUrgency, describe, programCoverage, suppress, groupMinimum, canOpen, scaleOf } from "./logic.js";
import { esc, list, count, card, quiet, upper, btn, row, option, text, pickList, status, bar, copyOf } from "./ui.js";

const sidesOf = kit => kit.template.organization.perspectives;
const program = kit => kit.collections.filter(c => c.details);
export const subjects = kit => [...(kit.live ? [kit.live] : []), ...program(kit), ...kit.collections.filter(c => c.id === kit.demo?.worked)];
const nameOf = (kit, c) => (c.details ? `${upper(kit.template.terms?.subject || "person")} ${c.label.replace(/^\D+/, "") || c.label}` : c.subject || c.label);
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
  return role === "owner" || !kit.demo?.views ? true : Boolean(rule?.opens.includes(view));
}
export const startFor = (kit, role) => { const r = kit.demo?.views?.roles.find(x => x.role === role); return r?.start || r?.opens[0]; };
const onlyReleased = (kit, role) => Boolean(kit.demo?.views?.roles.find(r => r.role === role)?.onlyReleased);
const canRelease = (kit, role) => role === "owner" || role === kit.template.collection?.release?.by;

// ---------- Who to talk to first ----------

export function queueView(ctx) {
  const { kit } = ctx, t = kit.template, all = program(kit).map(c => ({ c, r: resultOf(kit, c) })), cover = programCoverage(all.map(x => x.r));
  const order = byUrgency(orderOf(t)), ready = all.filter(x => x.r.lead).sort((a, b) => order(a.r.lead, b.r.lead) || all.indexOf(a) - all.indexOf(b));
  const waiting = all.filter(x => x.r.status === "waiting"), sides = sidesOf(kit), report = (t.reports || []).find(r => r.type === "work-queue");
  const pairs = all.reduce((n, x) => n + x.r.coverage.paired, 0), possible = all.reduce((n, x) => n + x.r.coverage.eligible, 0);
  const cardCount = q => q.count ?? (q.from.tier ? ready.filter(x => x.r.lead.tier === q.from.tier).length : all.filter(x => x.c.submissions.find(s => s.perspective === q.from.perspective)?.state === q.from.state).length);
  if (!all.length) return card("Nobody to list yet", "<p>People appear here once their forms are in.</p>", "chosen");
  return `<div class="grid">${card("", `<p class="number">${cover.paired} of ${cover.total}</p><p>${esc(t.terms?.subjects || "people")} paired: both forms are in</p>`)}
      ${card("", `<p class="number">${pairs} of ${possible}</p><p>questions paired. One pair doesn't mean everything is covered.</p>`)}
      ${card("", `<p class="number">${ready.filter(x => x.r.lead.tier === 1).length}</p><p>need a review right away</p>`)}</div>
    <section class="card chosen"><h2>Talk to these people, in this order</h2><ol class="queue">${ready.map(({ c, r }) => `<li><button type="button" class="line" data-act="person" data-arg="${esc(c.id)}"><strong>${esc(nameOf(kit, c))}</strong><span>${esc(`${r.lead.id} ${r.lead.item.title || r.lead.item.text}`)}</span>${status(urgent(r.lead), esc(reasonText(r.lead)))}</button></li>`).join("")}</ol></section>
    <h2 class="big">Not ready to compare</h2><div class="grid">${waiting.map(({ c, r }) => card(esc(nameOf(kit, c)), r.excluded.map(x => `<p>${esc(sides.find(s => s.id === x.perspective).label)}: ${x.reason.toLowerCase()}</p>`).join("") + (r.urgent.length ? `<p>${status("bad", "A critical answer already needs review")}</p>` : ""))).join("")}</div>
    ${report && kit.demo?.queue ? `<h2 class="big">Your open tasks</h2><div class="grid">${report.cards.map(name => { const q = kit.demo.queue.find(x => x.card === name); return q ? `<div class="card tight"><span class="number">${cardCount(q)}</span><span>${esc(name)}</span></div>` : ""; }).join("")}</div>` : ""}`;
}

export function firstInList(kit) {
  const order = byUrgency(orderOf(kit.template)), x = program(kit).map(c => ({ c, lead: resultOf(kit, c).lead })).filter(y => y.lead).sort((a, b) => order(a.lead, b.lead))[0];
  return x ? nameOf(kit, x.c) : "";
}

// ---------- Two views side by side ----------

function chosenSubject(ctx) {
  const { kit, state } = ctx, open = subjects(kit).filter(c => !onlyReleased(kit, state.role) || c.released);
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
  return `<div class="split">${picker(kit, open, c)}<div>${c.released ? status("good", "Released. Both sides can see this.") : status("watch", "Not released. The two sides can't see each other's answers.")}
      ${canRelease(kit, state.role) ? row(btn(c.released ? "Take the release back" : "Release to both sides", "release", c.id, { main: !c.released })) : ""}</div></div>
    ${r.status === "waiting" ? card("Waiting for both sides", r.excluded.map(x => `<p>${esc(sides.find(s => s.id === x.perspective).label)}: ${x.reason.toLowerCase()}</p>`).join("") + (r.urgent.length ? `<p>${status("bad", "A critical answer already needs review")}</p>` : "<p>PACT doesn't show a half-finished comparison.</p>"), "chosen")
    : `<div class="two even"><section><h2>Talk about these, in this order</h2><div class="options">${flagged.slice(0, kit.ui.more ? undefined : 6).map(f => pick(f.id, status(urgent(f), esc(reasonText(f))))).join("") || quiet("Nothing needs a discussion.")}</div>
        ${flagged.length > 6 ? btn(kit.ui.more ? "Show fewer" : `Show ${flagged.length - 6} more`, "more") : ""}
        ${extra.length ? `<h2 class="gap">Also always listed</h2><div class="options">${extra.map(id => { const x = r.rows.find(y => y.id === id); return pick(id, [...x.findings.filter(f => f.finding !== "aligned").map(f => esc(upper(f.finding))), ...(x.supportRequests.length ? ["Asked for help"] : [])].join(". ")); }).join("")}</div>` : ""}
        <details class="card gap"><summary><span class="title">${count(rest.length, "question")} with nothing to discuss</span></summary><div class="options">${rest.map(x => pick(x.id, x.findings.map(f => esc(upper(f.finding))).join(", ") || "No finding")).join("")}</div></details></section>
      <section class="card chosen" id="detail"><h2>${esc(`${sel.id} ${sel.item.title || sel.item.text}`)}</h2><div class="sides">${side(value)}${side(minus)}</div>
        <p><strong>${higher}</strong></p>
        <h3>Why it is ${entry ? "on the list" : "here"}</h3>${list([...(entry ? entry.reasons.map(x => esc(upper(x.why))) : []), ...sel.findings.map(f => esc(upper(f.finding)) + (f.autoAssign === false ? ". Recommended, not assigned" : "")), ...sel.responses.map(x => `${esc(sides.find(s => s.id === x.perspective).label)}: ${esc(x.response)}`)])}
        ${sel.supportRequests.map(q => `<h3>Request for help</h3><p>${esc(upper(q.type))}: ${esc(q.issue || "No details yet")} ${status("watch", esc(upper(q.status || "received")))}</p>`).join("")}
        <p class="soft">Both ratings stay as given. PACT never blends them into one.</p>
        <p><a class="button" href="${ctx.link("discover", "coaching")}">Open the coaching page</a></p>${entry && mayOpen(kit, state.role, "setup") ? `<p><a class="button" href="${ctx.link("discover", "setup")}">Change what comes first</a></p>` : ""}</section></div>
      <p class="note">Coverage: ${r.coverage.paired} of ${r.coverage.eligible} questions have a rating from both sides.</p>`}`;
}

// ---------- Coaching ----------

export function coachingView(ctx) {
  const { kit, state } = ctx, t = kit.template, { open, c } = chosenSubject(ctx);
  if (!c) return notReleased;
  const module = (t.modules || []).find(m => m.id.startsWith("coaching") && m.settings), r = resultOf(kit, c), sides = sidesOf(kit), set = module?.settings || {};
  if (r.status === "waiting") return `${picker(kit, open, c)}${card("Coaching starts when both forms are in", "<p>Nothing to talk about yet.</p>", "chosen")}`;
  const talk = ((kit.ui.talk ||= {})[c.id] ||= { ...(kit.demo?.coaching?.[c.id] || {}), factors: [], ending: "" }), lead = r.lead;
  const endings = [["agree", "We talked, and we agree"], ...(set.acknowledgment?.allowContinuedDisagreement ? [["differ", "We talked, and we still see it differently"]] : []), ["later", "We haven't talked yet"]];
  return `${picker(kit, open, c)}
    <section class="card chosen"><h2>${lead ? esc(`Start with ${lead.id} ${lead.item.title || lead.item.text}`) : "Nothing needs a discussion"}</h2>${lead ? `<p>${sides.map(s => `${esc(s.label)}: <strong>${lead.answers[s.id] ?? "no number"}</strong>`).join(". ")}. ${esc(reasonText(lead))}.</p>` : ""}<p>These ratings are kept as given, whatever you decide here.</p></section>
    <div class="grid wide">${sides.map(s => { const mine = state.role === "owner" || state.role === s.role;
      return card(`Comments: ${esc(t.organization.roles.find(x => x.id === s.role)?.label || s.label)}`, text(`talk-${s.id}`, mine ? "Only this person writes here" : "You can read this, not change it", talk[s.id], "talk", s.id, { long: true, readonly: !mine })); }).join("")}
      ${set.guidedQuestions ? card("Questions to ask each other", list(set.guidedQuestions.map(esc), "spaced")) : ""}
      ${set.contributingFactors ? card("What might explain it", `<div class="options">${set.contributingFactors.map(x => btn(esc(x), "factor", x, { on: talk.factors.includes(x), cls: "full" })).join("")}</div>`) : ""}
      ${card("The plan you share", text("talk-step", "Next step you both agree on", talk.step, "talk", "step", { long: true }) + (t.actions?.owners?.length ? pickList("talk-owner", "Who does it", [["", "Choose one"], ...t.actions.owners.map(o => [o, o])], talk.owner || "", "talk", "owner") : "") + text("talk-due", "By when", talk.due, "talk", "due"))}
      ${card("How did it end?", `<div class="options">${endings.map(([id, label]) => btn(label, "ending", id, { on: talk.ending === id, cls: "full" })).join("")}</div>${talk.ending === "differ" ? `<p>${status("good", "Recorded")} The talk happened. The disagreement stays on file, and nobody has to change a rating.</p>` : ""}`)}</div>`;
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
  const g = groupsBy(key);
  return `<section class="card chosen"><h2>The whole program</h2><p class="number">${cover.paired} of ${cover.total}</p><p>${esc(t.terms?.subjects || "people")} paired. ${ready.reduce((n, x) => n + x.r.coverage.paired, 0)} of ${all.reduce((n, x) => n + x.r.coverage.eligible, 0)} questions paired.</p></section>
    ${card("What leads each conversation", tiers.map(x => { const n = ready.filter(y => y.r.lead.tier === x.tier).length; return bar(esc(upper(x.label || describe(x.when))), n, { max: ready.length, shown: String(n) }); }).join(""))}
    ${card("By group", `${row(...keys.map(k => btn(esc(upper(k)), "by", k, { on: k === key })))}<ul class="results">${g.groups.map(x => `<li><strong>${esc(x.label)}</strong>: ${x.hidden ? "hidden, because the group is too small" : `${x.paired} of ${x.count} paired, ${x.first} need a review right away`}</li>`).join("")}</ul><p class="quiet">Groups under ${min} people are hidden. When one is hidden, the next smallest is hidden too, so nobody can work it out.</p>`)}
    ${card("Names", "<p>Totals come first. Opening a person's page needs permission, and that permission isn't decided yet.</p>")}`;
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

export const compareActs = {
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
  person(ctx, _, v) { Object.assign(ctx.kit.ui, { person: v, item: null, more: false }); return "draw"; },
  talk(ctx, key, v) { ctx.kit.ui.talk[chosenSubject(ctx).c.id][key] = v; },
};

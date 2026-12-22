// PACT shared logic. Every screen calls these functions; no screen keeps its own copy.
// Nothing here names a topic. Words, scales, thresholds and orders all arrive from the template.
// The same input always gives the same output. No AI is called or needed.

// ---------- Conditions (the "when" part of a rule) ----------

const asNumber = v => (typeof v === "number" ? v : v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));

function matches(test, raw) {
  return Object.entries(test).every(([op, want]) => {
    const n = asNumber(raw);
    switch (op) {
      case "not": return String(raw) !== String(want);
      case "eq": return raw !== null && raw !== undefined && String(raw) === String(want);
      case "in": return raw !== null && raw !== undefined && want.map(String).includes(String(raw));
      case "gte": return n !== null && n >= want;
      case "lte": return n !== null && n <= want;
      case "gt": return n !== null && n > want;
      case "lt": return n !== null && n < want;
      default: throw new Error(`Unknown test "${op}"`);
    }
  });
}

// context: { item, answers: { perspectiveId: value or null }, gap: number or null }
function holds(when, context) {
  return Object.entries(when).every(([key, value]) => {
    const answers = Object.values(context.answers);
    switch (key) {
      case "all": return value.every(w => holds(w, context));
      case "any": return value.some(w => holds(w, context));
      case "item": return Object.entries(value).every(([field, want]) => context.item[field] === want);
      case "anyPerspective": return answers.some(a => matches(value.answer, a));
      case "allPerspectives": return answers.length > 0 && answers.every(a => matches(value.answer, a));
      case "gap": return context.gap !== null && matches(value, Math.abs(context.gap));
      default: throw new Error(`Unknown condition "${key}"`);
    }
  });
}

// Says a condition in words, so a reason can always be read aloud.
export function describe(when) {
  const list = v => v.join(" or ");
  const answer = t => t.eq !== undefined ? `${t.eq}` : t.in ? list(t.in) : t.lte !== undefined ? `${t.lte} or below` : t.gte !== undefined ? `${t.gte} or above` : "a matching value";
  return Object.entries(when).map(([key, value]) => {
    switch (key) {
      case "all": return value.map(describe).join(", ");
      case "any": return value.map(describe).join(", or ");
      case "item": return Object.keys(value).map(k => `${k} item`).join(", ");
      case "anyPerspective": return `at least one side answered ${answer(value.answer)}`;
      case "allPerspectives": return `every side answered ${answer(value.answer)}`;
      case "gap": return `a gap of ${answer(value)}`;
      default: return key;
    }
  }).join(", ");
}

// ---------- The one priority order (decision D22) ----------

// The default. A template can carry its own "tier" rule, which replaces it.
export function defaultOrder(referencePerspective) {
  const critical = { item: { critical: true } };
  return {
    tiers: [
      { tier: 1, when: { all: [critical, { anyPerspective: { answer: { eq: 1 } } }] } },
      { tier: 2, when: { all: [critical, { anyPerspective: { answer: { eq: 2 } } }] } },
      { tier: 3, when: { gap: { in: [3, 2] } } },
      { tier: 4, when: { allPerspectives: { answer: { lte: 2 } } } },
      { tier: 5, when: { gap: { eq: 1 } } },
    ],
    ties: [
      { field: "gap", order: "desc" },
      { field: `answer.${referencePerspective}`, order: "asc" },
      { field: "order", order: "asc" },
    ],
  };
}

// items:   [{ id, order, critical }]
// ratings: { itemId: { perspectiveId: number, or null when there is no number } }
// order:   { tiers, ties }
// Returns every item that has a reason, most urgent first, with ALL its reasons.
export function priority(items, ratings, order) {
  const ranked = [];
  items.forEach((item, index) => {
    const answers = ratings[item.id] || {};
    const numbers = Object.values(answers).filter(n => n !== null);
    // A gap needs exactly two numbers. With one missing there is no gap, never a zero.
    const gap = numbers.length === 2 ? Math.abs(numbers[0] - numbers[1]) : null;
    const reasons = order.tiers.filter(t => holds(t.when, { item, answers, gap })).map(t => ({ tier: t.tier, why: t.label || describe(t.when) }));
    if (reasons.length) ranked.push({ id: item.id, item, index, answers, gap, tier: Math.min(...reasons.map(r => r.tier)), reasons });
  });
  return ranked.sort(byUrgency(order));
}

// Puts ranked entries in order. The list of people and each person's own page both use this,
// so the lead item can never differ between them.
export function byUrgency(order) {
  const read = (entry, field) => {
    if (field === "gap") return entry.gap;
    if (field === "order") return entry.item.order ?? entry.index;
    if (field.startsWith("answer.")) return entry.answers[field.slice(7)] ?? null;
    throw new Error(`Unknown tie-break "${field}"`);
  };
  return (a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    for (const { field, order: way } of order.ties) {
      const x = read(a, field), y = read(b, field);
      if (x === y) continue;
      if (x === null) return 1; // no value goes last
      if (y === null) return -1;
      return way === "desc" ? y - x : x - y;
    }
    return a.index - b.index;
  };
}

// ---------- Group privacy ----------

// A template can ask for a larger group, never a smaller one.
export const PRIVACY_FLOOR = 2;
export const groupMinimum = kit => Math.max(PRIVACY_FLOOR, kit.privacy?.minGroup || 0);

// groups: [{ id, label, count, ...values }]
// Hides each group below the minimum, and then as many more as it takes that nobody can
// work out a hidden group by subtracting the visible ones from the total.
export function suppress(groups, minimum) {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0);
  const hidden = new Set(groups.filter(g => g.count > 0 && g.count < floor));
  const hiddenCount = () => [...hidden].reduce((sum, g) => sum + g.count, 0);
  while (hidden.size && hiddenCount() < floor) {
    const next = groups.filter(g => g.count > 0 && !hidden.has(g)).sort((a, b) => a.count - b.count)[0];
    if (!next) break;
    hidden.add(next);
  }
  const total = groups.reduce((sum, g) => sum + g.count, 0);
  return {
    minimum: floor,
    // Nothing but the name survives on a hidden group: no count, no values.
    groups: groups.map(g => hidden.has(g) ? { id: g.id, label: g.label, hidden: true } : { ...g, hidden: false }),
    total: total > 0 && total < floor ? null : total,
  };
}

// A filter can expose someone two ways: by leaving too few people in view, or too few out of it.
export function filterIsSafe(everyone, selected, minimum) {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0), left = everyone - selected;
  return (selected === 0 || selected >= floor) && (left === 0 || left >= floor);
}

// ---------- Reading a template ----------

const ruleOf = (kit, kind, test = () => true) => (kit.rules || []).find(r => r.kind === kind && r.enabled !== false && test(r));
export const orderOf = kit => ruleOf(kit, "tier") || (kit.comparison ? defaultOrder(kit.comparison.direction.minus) : null);

function pointsOf(kit, item, value) {
  const scales = kit.scales || [];
  const scale = scales.find(s => s.id === item.scale) || scales.find(s => s.default) || scales[0];
  const option = scale?.options.find(o => o.value === value);
  return option && option.points !== undefined && !option.missing ? option.points : null;
}

// What an answer still needs, from the template's "require" rule, such as evidence or a justification.
export function needsFor(kit, item, perspectiveId, value) {
  if (value === null) return [];
  return (kit.rules || []).filter(r => r.kind === "require" && r.enabled !== false && (!r.appliesTo || r.appliesTo.includes(perspectiveId)))
    .flatMap(r => r.cases.filter(c => matches(c.when.answer, value)))
    .map(c => ({ perspective: perspectiveId, need: c.then.need, required: !c.then.optional || Boolean(c.then.requiredWhen && holds(c.then.requiredWhen, { item, answers: {}, gap: null })) }));
}

const SENT = new Set(["submitted", "locked", "released"]);

// ---------- Comparing two perspectives on one subject ----------

// Reasons are fixed sentences, so they can never carry private content.
function whyExcluded(collection, submission) {
  if (!submission) return "Not started.";
  if (!SENT.has(submission.state)) return "Not sent yet.";
  if (submission.event && submission.event !== collection.id) return "Belongs to a different event.";
  if (submission.scale && collection.scale && submission.scale !== collection.scale) return "Uses a different answer scale.";
  return null;
}

export function compare(kit, collection) {
  const perspectives = kit.organization.perspectives;
  const { value: high, minus: low } = kit.comparison.direction;
  const usable = {}, excluded = [];
  for (const p of perspectives) {
    const submission = (collection.submissions || []).find(s => s.perspective === p.id);
    const reason = whyExcluded(collection, submission);
    if (reason) excluded.push({ perspective: p.id, reason });
    else usable[p.id] = submission;
  }
  const waiting = excluded.length > 0;
  const items = kit.items.filter(i => i.shared !== false && (!i.scopes || !collection.scope || i.scopes.includes(collection.scope)));
  const gapRule = ruleOf(kit, "gap", r => r.between === "perspectives");
  const flags = (kit.rules || []).filter(r => r.kind === "flag" && r.scope === "item" && r.enabled !== false);

  const ratings = {};
  const rows = items.map(item => {
    const raw = {}, points = {};
    for (const p of perspectives) {
      raw[p.id] = usable[p.id]?.answers?.[item.id] ?? null;
      points[p.id] = raw[p.id] === null ? null : pointsOf(kit, item, raw[p.id]);
    }
    ratings[item.id] = points;
    const paired = points[high] !== null && points[low] !== null;
    const gap = paired ? points[high] - points[low] : null; // keeps its direction
    const findings = [];
    if (paired && gapRule) {
      const level = [...gapRule.levels].sort((a, b) => b.gap - a.gap).find(l => Math.abs(gap) >= l.gap);
      if (level) findings.push(level.finding);
    }
    if (!paired && !waiting && gapRule) for (const m of gapRule.missing || []) {
      const fits = (want, id) => (want === "numeric" ? points[id] !== null : raw[id] === want);
      const [a, b] = m.pair;
      if ((fits(a, high) && fits(b, low)) || (fits(a, low) && fits(b, high))) findings.push(m.finding);
    }
    const responses = [];
    for (const rule of flags) {
      if (rule.where && !holds(rule.where, { item, answers: raw, gap })) continue;
      if (rule.cases) {
        for (const p of perspectives) for (const c of rule.cases)
          if (matches(c.when.answer, raw[p.id])) responses.push({ perspective: p.id, response: c.then.response });
      } else if (holds(rule.when, { item, answers: raw, gap })) {
        findings.push({ finding: rule.then.finding, autoAssign: rule.then.autoAssign !== undefined ? rule.then.autoAssign : null });
      }
    }
    const supportRequests = Object.values(usable).flatMap(s => s.supportRequests || []).filter(r => r.item === item.id);
    const alwaysVisible = (kit.comparison.alwaysVisible || []).some(k => (k === "supportRequests" ? supportRequests.length > 0 : item[k] === true));
    return {
      id: item.id, item, raw, points, gap, paired,
      findings: findings.map(f => (typeof f === "string" ? { finding: f, autoAssign: null } : f)),
      responses, supportRequests, alwaysVisible,
      needs: perspectives.flatMap(p => needsFor(kit, item, p.id, raw[p.id])),
    };
  });

  const ranked = priority(items, ratings, orderOf(kit));
  return {
    status: waiting ? "waiting" : "compared",
    excluded, rows, ranked,
    // While one side is missing nothing leads. A critical answer already sent still goes to review.
    lead: waiting ? null : ranked[0] || null,
    urgent: waiting ? ranked : [],
    coverage: { paired: rows.filter(r => r.paired).length, eligible: rows.length },
  };
}

export function programCoverage(results) {
  return { paired: results.filter(r => r.coverage.paired > 0).length, total: results.length };
}

// ---------- Release ----------

// "form": a person filling in one side. They see the other side only after release.
// "review": the role the template names to release results. It opens once every side is locked in.
export function canOpen(kit, collection, { role, as }, perspectiveId) {
  const own = kit.organization.perspectives.find(p => p.id === perspectiveId).role === role;
  if (collection.released) return own || kit.organization.perspectives.some(p => p.role === role);
  if (as === "review") return role === kit.collection.release.by && kit.organization.perspectives.every(p => !whyExcluded(collection, collection.submissions.find(s => s.perspective === p.id)));
  return own;
}

// ---------- Actions: done, target met, and improved are three different things ----------

export function judge(action, visit) {
  const done = action.status === "completed";
  if (!visit) return { done, target: "unverified", next: [] };
  if (!visit.of) return { done, target: "inconclusive", next: ["adjust", "continue"] };
  return { done, target: visit.met >= visit.of ? "met" : "missed", next: ["close", "adjust", "continue"] };
}
// A change needs a number from before as well as after.
export const canClaimChange = (action, visit) => Boolean(action.baseline?.of && visit?.of);

// A rejected or edited suggestion never overwrites what the person wrote.
export function decideSuggestion(task, suggestion, decision) {
  const history = [...(task.history || []), { suggestion, decision }];
  return decision === "accept" ? { ...task, text: suggestion, original: task.original ?? task.text, history } : { ...task, history };
}

// ---------- Questions a person sees ----------

// stage and scope are optional. A stage can hide questions or use other wording.
export function questionsFor(kit, { stage, scope, perspective } = {}) {
  return (kit.items || [])
    .filter(i => !(i.hiddenAt || []).includes(stage) && (!i.scopes || !scope || i.scopes.includes(scope)) && (!i.perspectives || !perspective || i.perspectives.includes(perspective)))
    .map(i => ({ ...i, text: i.textAt?.[stage] || i.text }));
}
export function scaleOf(kit, item) {
  if (!item.scale && item.type === "text") return null;
  const scales = kit.scales || [];
  return scales.find(s => s.id === item.scale) || (item.type ? null : scales.find(s => s.default)) || null;
}

// ---------- Scores (projects that have weights and score levels) ----------

const percent = (got, max) => (max ? (100 * got) / max : null);
export const levelRule = kit => ruleOf(kit, "band", r => (r.appliesTo || []).includes("overall"));
// The unrounded score decides the level. The first level listed is the best one.
export function levelOf(rule, score) {
  return score === null || !rule ? null : rule.bands.find(b => (b.from !== undefined ? score >= b.from : score < b.below)).band;
}

export function scoreOne(kit, answers, stage) {
  const rule = levelRule(kit), items = questionsFor(kit, { stage });
  const missing = items.filter(i => answers[i.id] === undefined || answers[i.id] === null).map(i => i.id);
  if (!rule || missing.length) return { complete: false, missing, questions: items.length, overall: null, level: null, sections: [], teams: [], meters: [], reasons: [], fixes: [] };
  const optionOf = i => scaleOf(kit, i).options.find(o => o.value === answers[i.id]);
  const top = i => Math.max(...scaleOf(kit, i).options.map(o => o.points ?? 0));
  const share = list => percent(list.reduce((n, i) => n + (optionOf(i).points ?? 0), 0), list.reduce((n, i) => n + top(i), 0));
  const measured = (list, extra) => { const score = share(list); return { ...extra, score, level: levelOf(rule, score) }; };
  const sections = kit.sections.map(s => measured(items.filter(i => i.section === s.id), { id: s.id, name: s.name, weight: s.weight })).filter(s => s.score !== null);
  const teams = (kit.organization?.teams || []).map(t => measured(items.filter(i => i.team === t.id), { id: t.id, name: t.label })).filter(t => t.score !== null);
  // A meter is a score for a few chosen questions, such as one thing the project cares about most. It never changes the total.
  const meters = (kit.measures || []).filter(m => m.items).map(m => measured(items.filter(i => m.items.includes(i.id)), { id: m.id, name: m.label })).filter(m => m.score !== null);
  const overall = sections.reduce((n, s) => n + s.score * s.weight, 0) / sections.reduce((n, s) => n + s.weight, 0);

  let level = levelOf(rule, overall);
  const order = rule.bands.map(b => b.band), reasons = [];
  for (const cap of (kit.rules || []).filter(r => r.kind === "cap" && r.enabled !== false)) {
    const { item, answer, measure, band } = cap.when.any;
    const hits = measure ? { [measure]: { team: teams, section: sections }[measure] }[measure].filter(m => m.level === band).map(m => m.name)
      : items.filter(i => holds({ item }, { item: i, answers: {}, gap: null }) && matches(answer, answers[i.id])).map(i => i.id);
    if (!hits.length) continue;
    reasons.push({ rule: cap.id, explain: cap.explain, because: hits, changed: order.indexOf(level) < order.indexOf(cap.then.bestBand) });
    if (order.indexOf(level) < order.indexOf(cap.then.bestBand)) level = cap.then.bestBand;
  }

  const sort = ruleOf(kit, "sort", r => r.target === "fixes");
  const fixes = !sort ? [] : items.filter(i => matches(sort.where.answer, answers[i.id])).map(i => {
    const s = sections.find(x => x.id === i.section), size = items.filter(x => x.section === i.section).length;
    const prefix = (kit.content || []).find(c => c.type === "fix-prefix" && c.forAnswer === answers[i.id]);
    return { id: i.id, mustHave: i.mustHave === true, order: i.order, pointsLost: (s.weight / size) * (1 - (optionOf(i).points ?? 0) / top(i)), text: `${prefix ? prefix.text + " " : ""}${i.fixAt?.[stage] || i.fix}` };
  }).sort((a, b) => {
    for (const k of sort.keys) {
      if (k.onlyWhen && !Object.entries(k.onlyWhen).every(([f, v]) => a[f] === v && b[f] === v)) continue;
      const d = k.order === "true-first" ? b[k.field] - a[k.field] : k.order === "desc" ? b[k.field] - a[k.field] : a[k.field] - b[k.field];
      if (Math.abs(d) > 1e-9) return d;
    }
    return 0;
  });
  return { complete: true, missing, questions: items.length, overall, level, sections, teams, meters, reasons, fixes };
}

// Which submission counts as the official one, from the template's "select" rule.
export function officialOf(kit, responses) {
  const rule = ruleOf(kit, "select");
  const from = rule ? responses.filter(r => r.role === rule.from.role) : [];
  return from.sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
}

// Someone who answers again replaces their own earlier answers.
export const latestOf = responses => responses.filter(r => !r.person || !responses.some(x => x.person === r.person && x.date > r.date));

// ---------- Teams side by side, with nobody standing alone ----------

// The template's team reports say which roles belong together. The official form stands by itself, because it speaks for the place.
// A team that is too small is joined with another small team, or with the smallest team that is large enough.
// If there is nobody to join, it is left out and only counted. Every number in a team report comes from these columns.
export function teamColumns(kit, responses) {
  const floor = groupMinimum(kit), now = latestOf(responses.filter(r => scoreOne(kit, r.answers, r.stage).complete)), official = officialOf(kit, now);
  const place = r => kit.organization.teams.findIndex(t => t.id === r.team); // the template's own team order settles ties
  const teams = (kit.reports || []).filter(r => r.type === "team-report").sort((a, b) => place(a) - place(b)).map(r => ({ ids: [r.id], names: [r.column], people: now.filter(x => x !== official && r.roles.includes(x.role)) })).filter(g => g.people.length);
  const join = list => ({ ids: list.flatMap(g => g.ids), names: list.flatMap(g => g.names), people: list.flatMap(g => g.people) });
  const small = teams.filter(g => g.people.length < floor), columns = teams.filter(g => g.people.length >= floor);
  let hidden = 0;
  if (small.length) {
    const joined = join(small);
    if (joined.people.length >= floor) columns.push(joined);
    else if (columns.length) { const least = columns.reduce((a, b) => (b.people.length < a.people.length ? b : a)); columns.splice(columns.indexOf(least), 1, join([least, joined])); }
    else hidden = joined.people.length;
  }
  if (official) columns.unshift({ ids: ["official"], names: [kit.organization.roles.find(r => r.id === official.role).label], people: [official], official: true });
  return { columns, hidden, count: columns.reduce((n, g) => n + g.people.length, 0), official };
}

// How many people gave each answer to one question, or null when too few were asked it.
export function tallyOf(kit, column, item) {
  const said = column.people.filter(r => !(item.hiddenAt || []).includes(r.stage)).map(r => r.answers[item.id]).filter(Boolean);
  return !said.length || (!column.official && said.length < groupMinimum(kit)) ? null : scaleOf(kit, item).options.map(o => said.filter(v => v === o.value).length);
}
// Several columns together. "percent" counts not knowing as nothing in place. "firm" leaves it out, so it never looks like disagreement.
export function sumOf(kit, columns, item) {
  const tallies = columns.map(c => tallyOf(kit, c, item)).filter(Boolean);
  if (!tallies.length) return null;
  const options = scaleOf(kit, item).options, top = Math.max(...options.map(o => o.points ?? 0)), counts = options.map((_, i) => tallies.reduce((n, t) => n + t[i], 0));
  const total = counts.reduce((a, b) => a + b, 0), sure = counts.reduce((n, c, i) => n + (options[i].missing ? 0 : c), 0), got = counts.reduce((n, c, i) => n + (options[i].missing ? 0 : c * (options[i].points ?? 0)), 0);
  return { counts, total, unsure: total - sure, percent: percent(got, total * top), firm: percent(got, sure * top) };
}
// The scores of one or more columns: each section, each team's work, each meter, and the total.
export function columnScores(kit, columns) {
  const average = items => { const l = items.map(i => sumOf(kit, columns, i)).filter(Boolean).map(x => x.percent); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
  const sections = kit.sections.map(s => ({ id: s.id, name: s.name, weight: s.weight, score: average(kit.items.filter(i => i.section === s.id)) }));
  return {
    sections, overall: sections.every(s => s.score !== null) ? sections.reduce((n, s) => n + s.score * s.weight, 0) / sections.reduce((n, s) => n + s.weight, 0) : null,
    teams: (kit.organization?.teams || []).map(t => ({ id: t.id, name: t.label, score: average(kit.items.filter(i => i.team === t.id)) })),
    meters: (kit.measures || []).filter(m => m.items).map(m => ({ id: m.id, name: m.label, score: average(kit.items.filter(i => m.items.includes(i.id))) })),
  };
}

// ---------- Analysis briefs: one set of numbers, different decisions ----------

// figures: { areas: [{ id, label, score, validResponses }], groups: [{ id, label, score, count }], checks: { name: true or false } }
export function runBrief(brief, figures) {
  return (brief.rules || []).map(rule => {
    if (rule.kind === "flag" && rule.scope === "section") {
      const tests = rule.when.all, scoreTest = tests.find(p => p.score).score, countTest = tests.find(p => p.validResponses).validResponses;
      return { rule, kind: "areas", scoreTest, countTest, areas: figures.areas.map(a => ({
        ...a, status: !matches(scoreTest, a.score) ? "clear" : a.validResponses === null ? "count-missing" : matches(countTest, a.validResponses) ? "flagged" : "too-few",
      })) };
    }
    if (rule.kind === "gap" && rule.between === "groups") {
      const sorted = [...figures.groups].sort((a, b) => b.score - a.score), gap = sorted[0].score - sorted.at(-1).score;
      const level = [...rule.levels].sort((a, b) => b.gap - a.gap).find(l => gap >= l.gap) || null;
      const unchecked = (rule.checkFirst || []).filter(c => figures.checks[c] !== true);
      return { rule, kind: "groups", gap, high: sorted[0], low: sorted.at(-1), level, unchecked, status: !level ? "clear" : unchecked.length ? "check-first" : "flagged" };
    }
    throw new Error(`No way to run a "${rule.kind}" rule in a brief`);
  });
}

// A change needs a baseline, dates and a unit. Until then it is not shown as a number.
export function changeCard(change) {
  const missing = ["baseline", "from", "to", "unit"].filter(k => !change?.[k]);
  return missing.length ? { available: false, missing } : { available: true, missing };
}
// "6 of 10" then "8 of 10". Never called a trend, never given a cause.
export function sampleChange(before, after) {
  const read = t => { const m = String(t).match(/^(\d+) of (\d+)$/); return { met: Number(m[1]), of: Number(m[2]) }; };
  const a = read(before), b = read(after);
  return { from: percent(a.met, a.of), to: percent(b.met, b.of), points: Math.round(percent(b.met, b.of) - percent(a.met, a.of)), small: a.of < 30 || b.of < 30 };
}

// ---------- Is this template sound? (the owner sees the answer in plain words) ----------

export const SHARED_SECTIONS = ["schema", "id", "version", "status", "note", "identity", "terms", "organization", "privacy", "stages", "scales", "sections", "items", "forms", "collection", "measures", "rules", "comparison", "briefs", "reports", "actions", "content", "modules"];
const RULE_KINDS = ["band", "cap", "select", "sort", "tier", "flag", "gap", "require", "suppress"];
export function validateTemplate(t) {
  const out = [];
  for (const k of Object.keys(t)) if (!SHARED_SECTIONS.includes(k)) out.push(`PACT doesn't recognize the setting "${k}".`);
  const ids = (t.items || []).map(i => i.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) out.push(`Two questions share the id "${id}". Each needs its own.`);
  for (const rule of t.rules || []) {
    if (!RULE_KINDS.includes(rule.kind)) out.push(`PACT doesn't know how to run the rule "${rule.id}".`);
    if (!rule.explain) out.push(`The rule "${rule.id}" doesn't say, in plain words, what it does.`);
  }
  for (const i of t.items || []) if (i.section && !(t.sections || []).some(x => x.id === i.section)) out.push(`Question ${i.id} names a section that doesn't exist.`);
  if (t.privacy?.minGroup !== undefined && !(Number.isInteger(t.privacy.minGroup) && t.privacy.minGroup >= PRIVACY_FLOOR)) out.push(`The smallest group must be ${PRIVACY_FLOOR} or more.`);
  return out;
}

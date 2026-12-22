// PACT shared logic. Every screen calls these functions; no screen keeps its own copy.
// Nothing here names a topic. Words, scales, thresholds and orders all arrive from the template.
// The same input always gives the same output. No AI is called or needed.

// ---------- Conditions (the "when" part of a rule) ----------

const asNumber = v => (typeof v === "number" ? v : v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));

function matches(test, raw) {
  return Object.entries(test).every(([op, want]) => {
    const n = asNumber(raw);
    switch (op) {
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
  const read = (entry, field) => {
    if (field === "gap") return entry.gap;
    if (field === "order") return entry.item.order ?? entry.index;
    if (field.startsWith("answer.")) return entry.answers[field.slice(7)] ?? null;
    throw new Error(`Unknown tie-break "${field}"`);
  };
  return ranked.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    for (const { field, order: way } of order.ties) {
      const x = read(a, field), y = read(b, field);
      if (x === y) continue;
      if (x === null) return 1; // no value goes last
      if (y === null) return -1;
      return way === "desc" ? y - x : x - y;
    }
    return a.index - b.index;
  });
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

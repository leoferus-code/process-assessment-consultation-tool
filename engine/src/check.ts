// Is this template sound? Every problem comes back in plain words, with the place to look.
import { asksAbout, CAN_LEAD, canBeReached, waitsFor } from "./asking.ts";
import type { Ask } from "./asking.ts";
import { isDay } from "./answers.ts";
import { bringUpToDate } from "./files.ts";
import { PARTS } from "./parts.ts";
import { checkShape } from "./shapes.ts";
import { FORMATS, TEMPLATE } from "./shape.ts";
import { COUNTABLE } from "./cards.ts";
import { PRIVACY_FLOOR } from "./privacy.ts";
import type { Problem } from "./shapes.ts";
import type { Answer, Rule, Template, Test, When } from "./types.ts";

type Entry = { id: string };

export function checkTemplate(input: unknown): Problem[] {
  try { return checkAll(input); } catch (e) { if (e instanceof RangeError) return [{ at: "the file", message: "This template has settings inside settings, too deep to read." }]; throw e; }
}
function checkAll(input: unknown): Problem[] {
  const { unknown, broken } = checkShape(input, TEMPLATE);
  // Deeper checks need a readable file. They run once the basics are right, so nobody chases a problem that isn't there.
  return broken.length ? [...unknown, ...broken] : [...unknown, ...checkMeaning(input as Template)];
}
export const validateTemplate = (t: unknown): string[] => checkTemplate(t).map(p => p.message);

// For a file somebody hands over. It is used whole, or not at all.
export function readTemplate(file: string): { template: Template; problems: []; changes: string[] } | { template: null; problems: Problem[] } {
  let parsed: unknown;
  try { parsed = JSON.parse(file.replace(/^\uFEFF/, "")); } catch { return { template: null, problems: [{ at: "the file", message: "PACT can't read this file. It may be damaged, or not a PACT template." }] }; }
  const { template, changes } = bringUpToDate(parsed), problems = checkTemplate(template);
  return problems.length ? { template: null, problems } : { template: template as Template, problems: [], changes };
}

function checkMeaning(t: Template): Problem[] {
  const out: Problem[] = [], say = (at: string, message: string) => { out.push({ at, message }); };
  const org = t.organization || {}, items = t.items || [], scales = t.scales || [], collection = t.collection || {}, rules = t.rules || [];
  const ids = (list?: Entry[]) => new Set((list || []).map(x => x.id));
  const roles = ids(org.roles), teams = ids(org.teams), sides = ids(org.perspectives), stages = ids(t.stages), sections = ids(t.sections), scopes = ids(collection.scopes), forms = ids(t.forms), scaleIds = ids(scales), itemIds = ids(items), measures = ids(t.measures);
  const known = (set: Set<string>, id: string | undefined, at: string, who: string, what: string) => { if (id !== undefined && !set.has(id)) say(at, `${who} names ${what} "${id}", which doesn't exist.`); };
  const each = (set: Set<string>, list: string[] | undefined, at: string, who: string, what: string) => (list || []).forEach(id => known(set, id, at, who, what));

  // About the template
  if (!FORMATS.includes(t.schema as string)) say("schema", `This file says it is "${t.schema}". This version of PACT reads ${FORMATS.join(" and ")}.`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id)) say("id", `The id "${t.id}" may only use small letters, numbers and single dashes.`);
  if (!/^\d+\.\d+\.\d+$/.test(t.version)) say("version", `The version "${t.version}" must look like 1.0.0.`);

  // No two things with one id
  const once = (list: Entry[] | undefined, at: string, what: string) => { const all = (list || []).map(x => x.id); for (const id of new Set(all.filter((x, i) => all.indexOf(x) !== i))) say(`${at} > ${id}`, `Two ${what} share the id "${id}". Each needs its own.`); };
  once(items, "items", "questions"); once(rules, "rules", "rules"); once(scales, "scales", "answer scales"); once(t.sections, "sections", "sections"); once(t.stages, "stages", "stages"); once(t.forms, "forms", "forms");
  once(org.roles, "organization > roles", "roles"); once(org.teams, "organization > teams", "teams"); once(org.perspectives, "organization > perspectives", "sides"); once(t.measures, "measures", "measures"); once(t.reports, "reports", "reports"); once(t.content, "content", "text blocks"); once(t.modules, "modules", "add-ons"); once(t.briefs, "briefs", "briefs"); once(t.scaleMaps, "scaleMaps", "scale maps"); once(collection.scopes, "collection > scopes", "scopes");

  // Who
  for (const r of org.roles || []) known(teams, r.team, `organization > roles > ${r.id} > team`, `The role ${r.id}`, "the team");
  for (const p of org.perspectives || []) { const at = `organization > perspectives > ${p.id}`; known(roles, p.role, `${at} > role`, `The side ${p.id}`, "the role"); known(forms, p.form as string | undefined, `${at} > form`, `The side ${p.id}`, "the form"); }
  const seen = new Set<string>();
  for (const a of t.privacy?.access || []) {
    const at = `privacy > access > ${a.role}`;
    known(roles, a.role, at, "The access list", "the role");
    if (seen.has(a.role)) say(at, `The role "${a.role}" is in the access list twice. Join the two lines.`);
    seen.add(a.role);
    for (const p of a.whenAllowed || []) if (a.may.includes(p)) say(at, `The role "${a.role}" has "${p}" both always and only when allowed. Choose one.`);
  }

  // Safeguards. A template may make them stricter, never looser.
  const p = t.privacy || {};
  for (const k of ["minGroup", "staffTallyMinimum"] as const) { const n = p[k]; if (n !== undefined && !(Number.isInteger(n) && (n as number) >= PRIVACY_FLOOR)) say(`privacy > ${k}`, `The smallest group must be ${PRIVACY_FLOOR} or more.`); }
  for (const k of ["combineLoneStaff", "hideLastLoneResponse"]) if (p[k] === false) say(`privacy > ${k}`, `"${k}" protects people who would stand alone. A template can't switch it off.`);
  if (p.anonymous && p.matchAcrossRounds) say("privacy > matchAcrossRounds", "This project is anonymous, so people can't be matched between rounds.");
  if (p.anonymous) for (const r of org.roles || []) if (r.givesName) say(`organization > roles > ${r.id} > givesName`, `This project is anonymous, but the role ${r.id} gives a name.`);

  // What is asked
  for (const s of t.stages || []) known(stages, s.scoredAs as string | undefined, `stages > ${s.id} > scoredAs`, `The stage ${s.id}`, "the stage");
  for (const s of scales) {
    const values = s.options.map(o => String(o.value));
    for (const v of new Set(values.filter((x, i) => values.indexOf(x) !== i))) say(`scales > ${s.id} > options > ${v}`, `The answer scale ${s.id} has the choice "${v}" twice.`);
    for (const o of s.options) if ((o.points ?? 0) < 0) say(`scales > ${s.id} > options > ${o.value}`, `The choice "${o.value}" has fewer than 0 points.`);
  }
  if (scales.filter(s => s.default).length > 1) say("scales", "Only one answer scale can be the default.");
  const weighted = (t.sections || []).filter(s => s.weight !== undefined), weight = weighted.reduce((n, s) => n + s.weight, 0);
  if (weighted.length && weighted.length < sections.size) say("sections", "Some sections have a weight and some don't. Give every section one, or none.");
  else if (weighted.some(s => s.weight < 0)) say("sections", "A section can't weigh less than 0.");
  else if (weighted.length && Math.abs(weight - 100) > 1e-9) say("sections", `The section weights add up to ${weight}. They must add up to 100.`);
  for (const i of items) {
    const at = `items > ${i.id}`, who = `Question ${i.id}`, scale = ["text", "number", "date"].includes(i.type ?? "") ? undefined : i.scale === undefined ? scales.find(s => s.default) : scales.find(s => s.id === i.scale);
    if (i.section !== undefined && !sections.has(i.section)) say(`${at} > section`, `${who} names a section that doesn't exist.`);
    known(teams, i.team, `${at} > team`, who, "the team"); known(scaleIds, i.scale, `${at} > scale`, who, "the answer scale");
    each(stages, i.hiddenAt, `${at} > hiddenAt`, who, "the stage"); each(stages, Object.keys(i.textAt || {}), `${at} > textAt`, who, "the stage"); each(stages, Object.keys(i.fixAt || {}), `${at} > fixAt`, who, "the stage");
    each(scopes, i.scopes, `${at} > scopes`, who, "the scope"); each(sides, i.perspectives, `${at} > perspectives`, who, "the side"); each(measures, i.meters as string[] | undefined, `${at} > meters`, who, "the measure");
    if (scale) each(new Set(scale.options.map(o => String(o.value))), Object.keys((i.anchors as object) || {}), `${at} > anchors`, who, "the choice");
  }
  for (const i of items) {
    if (i.type !== "number" && (i.unit !== undefined || i.min !== undefined || i.max !== undefined)) say(`items > ${i.id}`, `Question ${i.id} has a unit or a limit, which only works for a number.`);
    if (typeof i.min === "number" && typeof i.max === "number" && i.min > i.max) say(`items > ${i.id}`, `Question ${i.id} has a lowest number above its highest.`);
    if (["text", "number", "date"].includes(i.type ?? "") && i.scale !== undefined) say(`items > ${i.id} > scale`, `Question ${i.id} is answered with a ${i.type}, so it can't use an answer scale.`);
    if (["rating", "choice", "many"].includes(i.type ?? "") && i.scale === undefined && !scales.some(s => s.default)) say(`items > ${i.id} > scale`, `Question ${i.id} needs an answer scale, and the project has no default one.`);
  }
  // Questions that depend on an earlier answer
  const place = (id: string) => { const n = items.findIndex(i => i.id === id); return [items[n]?.order ?? n, n] as const; }, before = (a: string, b: string) => { const x = place(a), y = place(b); return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]); };
  let complex = 0;
  const strange = (a: Ask): boolean => Object.keys(a.answer || {}).some(k => !["eq", "not", "in", "gte", "lte", "gt", "lt"].includes(k)) || [...(a.all || []), ...(a.any || [])].some(strange) || (items.some(x => x.askWhen && x.askWhen !== a && Object.keys(x.askWhen.answer || {}).some(k => !["eq", "not", "in", "gte", "lte", "gt", "lt"].includes(k))));
  for (const i of items) if (i.askWhen) {
    const at = `items > ${i.id} > askWhen`, who = `Question ${i.id}`, start = out.length;
    const look = (a: Ask): void => {
      if (!a.question && !a.all?.length && !a.any?.length) return say(at, `${who} waits for an earlier answer, but doesn't say which one.`);
      if (Boolean(a.question) !== Boolean(a.answer && Object.keys(a.answer).length)) return say(at, `${who} must name both an earlier question and the answer that opens it.`);
      const lead = items.find(x => x.id === a.question), kind = lead?.type ?? "rating";
      if (a.question && !lead) say(at, `${who} waits for the question "${a.question}", which doesn't exist.`);
      else if (lead && !CAN_LEAD.includes(kind)) say(at, `${who} waits for question ${lead.id}, which is answered with ${kind === "date" ? "a date" : "words"}. Only a choice, a rating or a number can open another question.`);
      else if (lead && kind !== "number") { const scale = lead.scale === undefined ? scales.find(s => s.default) : scales.find(s => s.id === lead.scale), values = new Set(scale?.options.map(o => String(o.value))); for (const v of [a.answer!.eq, a.answer!.not, ...(a.answer!.in || [])]) if (v !== undefined && !values.has(String(v))) say(at, `${who} waits for the answer "${v}" to question ${lead.id}, which isn't one of its choices.`); }
      for (const x of [...(a.all || []), ...(a.any || [])]) look(x);
    };
    look(i.askWhen);
    // A misspelled test is named already. Trying it out would only stop the check.
    if (out.length > start || strange(i.askWhen)) continue;
    if (waitsFor(t, i.id).includes(i.id)) say(at, `${who} waits for itself, through ${asksAbout(i.askWhen).join(" and ")}. So nobody could ever see it.`);
    else { const late = asksAbout(i.askWhen).find(q => !before(q, i.id)); if (late) say(at, `${who} waits for question ${late}, which comes after it. Move it further down.`); else if (complex < 20 && canBeReached(t, i.id) !== true) { complex++; say(at, canBeReached(t, i.id) === false ? `Nobody could ever see question ${i.id}. No set of answers opens it.` : `Question ${i.id} waits for so many things at once that PACT can't check it. Make the condition simpler.`); } }
  }
  once(t.sources, "sources", "sources"); once(t.layouts, "layouts", "dashboards");
  for (const s of t.sources || []) if (s.date !== undefined && s.date !== "" && !isDay(s.date)) say(`sources > ${s.id} > date`, `The source "${s.title}" needs a real date, such as 2026-12-31.`);
  for (const l of t.layouts || []) {
    each(roles, l.for, `layouts > ${l.id} > for`, `The dashboard ${l.label}`, "the role"); once(l.cards, `layouts > ${l.id} > cards`, "cards");
    for (const c of l.cards) if (c.type === "brief") { if (!c.brief) say(`layouts > ${l.id} > ${c.id}`, `The card ${c.id} must say which question it answers.`); known(ids(t.briefs), c.brief, `layouts > ${l.id} > ${c.id}`, `The card ${c.id}`, "the brief"); }
  }
  const pairs = new Set<string>();
  for (const m of t.scaleMaps || []) {
    const at = `scaleMaps > ${m.id}`, who = `The scale map ${m.id}`, key = `${m.fromVersion} ${m.fromScale} ${m.toScale}`, to = scales.find(s => s.id === m.toScale);
    if (!/^\d+\.\d+\.\d+$/.test(m.fromVersion)) say(at, `${who} must say which version it comes from, such as 1.0.0.`);
    if (pairs.has(key)) say(at, `Two scale maps translate the same scale from version ${m.fromVersion}. Keep one.`);
    pairs.add(key); known(scaleIds, m.toScale, at, who, "the answer scale");
    if (!Object.keys(m.values).length) say(at, `${who} doesn't say what any old choice means.`);
    if (to) for (const v of Object.values(m.values)) if (!to.options.some(o => o.value === v)) say(at, `${who} points to the choice "${v}", which isn't on the scale ${m.toScale}.`);
  }
  if (((t.comparison?.observers as { minPeople?: number } | undefined)?.minPeople ?? 2) < 2) say("comparison > observers > minPeople", "A pattern between observers needs at least 2 people.");
  for (const f of (t.forms || []) as { id: string; perspective?: string }[]) known(sides, f.perspective, `forms > ${f.id}`, `The form ${f.id}`, "the side");
  known(roles, collection.release?.by, "collection > release > by", "The release setting", "the role");
  known(sides, collection.scopeSetBy, "collection > scopeSetBy", "The scope setting", "the side");
  each(sides, collection.scopeShownTo, "collection > scopeShownTo", "The scope setting", "the side"); each(sides, collection.sequence, "collection > sequence", "The order of the forms", "the side");
  each(roles, collection.drafts?.roles, "collection > drafts > roles", "The drafts setting", "the role"); each(sides, collection.supportRequests?.from, "collection > supportRequests > from", "The help requests setting", "the side");
  if (t.comparison) {
    const { value, minus } = t.comparison.direction;
    known(sides, value, "comparison > direction > value", "The comparison", "the side"); known(sides, minus, "comparison > direction > minus", "The comparison", "the side");
    if (value === minus) say("comparison > direction", "The comparison needs two different sides.");
    if (!collection.release?.by) say("collection > release", "This project compares two sides, so it must say which role releases the results.");
  }
  for (const m of t.measures || []) each(itemIds, m.items, `measures > ${m.id} > items`, `The measure ${m.id}`, "the question");

  // Rules
  const answers = new Set(scales.flatMap(s => s.options.map(o => String(o.value))));
  const overall = rules.find(r => r.kind === "band" && (r.appliesTo || []).includes("overall")), levels = new Set(overall?.kind === "band" ? overall.bands.map(b => b.band) : []);
  if (overall && !weighted.length) say(`rules > ${overall.id}`, `The rule ${overall.id} gives the whole project a level, so the sections need weights.`);
  const answerTest = (test: Test | undefined, at: string, who: string) => { for (const v of [test?.eq, test?.not, ...(test?.in || [])]) if (v !== undefined && !answers.has(String(v))) say(at, `${who} looks for the answer "${v}", which isn't on any answer scale.`); };
  const notEmpty = (test: Test | undefined, at: string, who: string) => { if (test && !Object.keys(test).length) say(at, `${who} has an empty test, so it would always be true.`); };
  const condition = (w: When, at: string, who: string, section: boolean): void => {
    if (!Object.keys(w).length) say(at, `${who} has an empty condition, so it would always be true.`);
    for (const x of [...(w.all || []), ...(w.any || [])]) condition(x, at, who, section);
    for (const x of [w.anyPerspective?.answer, w.allPerspectives?.answer, w.gap, w.score, w.validResponses]) notEmpty(x, at, who);
    if (section ? w.item || w.anyPerspective || w.allPerspectives || w.gap : w.score || w.validResponses) say(at, `${who} mixes conditions about a question with conditions about a section.`);
    if (!section) for (const x of [w.anyPerspective?.answer, w.allPerspectives?.answer]) answerTest(x, at, who);
  };
  const checkRule = (r: Rule, from: string, inBrief: boolean): void => {
    const at = `${from} > ${r.id}`, who = `The rule ${r.id}`;
    if (!r.explain?.trim()) say(at, `The rule "${r.id}" doesn't say, in plain words, what it does.`);
    if (inBrief && !(r.kind === "flag" && r.scope === "section") && !(r.kind === "gap" && r.between === "groups")) say(at, `${who} can't run in a brief. A brief can flag a section, or compare groups.`);
    switch (r.kind) {
      case "band": {
        const from = r.bands.slice(0, -1).map(b => b.from), last = r.bands.at(-1);
        if (r.bands.length < 2 || from.some(n => n === undefined) || last?.below === undefined) say(at, `${who} must list its levels from best to worst: "from" on each, and "below" on the last.`);
        else if (from.some((n, i) => i > 0 && n! >= from[i - 1]!) || last.below !== from.at(-1)) say(at, `${who} has levels that overlap or leave a hole between them.`);
        break;
      }
      case "cap": {
        const a = r.when.any;
        if (!levels.has(r.then.bestBand)) say(at, `${who} limits the result to "${r.then.bestBand}", which isn't one of the score levels.`);
        if (a.measure ? !a.band || a.item || a.answer : !a.item || !a.answer) say(at, `${who} must look at either a question's answer, or the level of a team or section.`);
        if (a.band !== undefined && !levels.has(a.band)) say(at, `${who} looks for the level "${a.band}", which isn't one of the score levels.`);
        answerTest(a.answer, at, who); notEmpty(a.answer, at, who); break;
      }
      case "select":
        known(roles, r.from.role, at, who, "the role");
        // The official form is shown by itself, so it can only come from someone who gives a name.
        if (roles.has(r.from.role) && !org.roles!.find(x => x.id === r.from.role)!.givesName) say(at, `${who} makes one person's form official, so everyone sees it alone. The role "${r.from.role}" gives no name, so its forms must stay in a group.`);
        break;
      case "sort": answerTest(r.where.answer, at, who); notEmpty(r.where.answer, at, who); break;
      case "tier": {
        const tiers = r.tiers.map(x => x.tier);
        if (new Set(tiers).size < tiers.length) say(at, `${who} uses the same level number twice.`);
        for (const x of r.tiers) condition(x.when, `${at} > ${x.tier}`, `${who}, level ${x.tier},`, false);
        for (const x of r.ties) if (!["gap", "order"].includes(x.field) && !(x.field.startsWith("answer.") && sides.has(x.field.slice(7)))) say(at, `${who} breaks ties by "${x.field}", which PACT doesn't know.`);
        break;
      }
      case "flag":
        if (r.scope === "section" ? !r.when || !r.then : !(r.when && r.then) && !(r.where && r.cases)) say(at, `${who} needs a condition, and what to say when it is true.`);
        if (r.scope === "section" && !(r.when?.all?.some(x => x.score) && r.when.all.some(x => x.validResponses))) say(at, `${who} must test both a score and how many people answered.`);
        if (r.when) condition(r.when, at, who, r.scope === "section");
        if (r.where) condition(r.where, at, who, false);
        for (const c of r.cases || []) { answerTest(c.when.answer, at, who); notEmpty(c.when.answer, at, who); }
        break;
      case "gap":
        if (!r.levels.length || r.levels.some(x => x.gap < 0)) say(at, `${who} needs at least one level, and no level can be below 0.`);
        for (const m of r.missing || []) { if (m.pair.length !== 2) say(at, `${who} must name two answers in each pair.`); for (const v of m.pair) if (v !== "numeric" && !answers.has(v)) say(at, `${who} looks for the answer "${v}", which isn't on any answer scale.`); }
        break;
      case "require": each(sides, r.appliesTo, at, who, "the side"); for (const c of r.cases) { answerTest(c.when.answer, at, who); notEmpty(c.when.answer, at, who); }
    }
  };
  for (const r of rules) if (r && typeof r === "object") checkRule(r, "rules", false);
  for (const b of (t.briefs || []) as { id: string; rules?: Rule[] }[]) for (const r of b.rules || []) checkRule(r, `briefs > ${b.id}`, true);

  // Ready-made parts and add-ons
  for (const m of t.modules || []) {
    const at = `modules > ${m.id}`, part = Object.hasOwn(PARTS, m.id) ? PARTS[m.id] : undefined;
    if (!part && m.type !== "add-on" && m.version === undefined) say(at, `PACT has no part called "${m.id}". Use one of: ${Object.keys(PARTS).join(", ")}. An add-on must say that it is one.`);
    if (part && m.enabled === true && !(part.has(t) && part.parts.every(p => PARTS[p]!.has(t)))) say(at, `"${part.name}" is switched on, but the project doesn't have what it needs: ${part.needs.toLowerCase()}.`);
  }

  // What people see
  const reported = new Map<string, string>();
  for (const r of t.reports || []) {
    const at = `reports > ${r.id}`, who = `The report ${r.id}`;
    known(teams, r.team, at, who, "the team"); each(roles, r.roles, at, who, "the role");
    if (r.type === "team-report") {
      if (!r.team || !r.roles?.length || !r.column) say(at, `${who} needs a team, at least one role, and a column name.`);
      for (const role of r.roles || []) { if (reported.has(role)) say(at, `The role "${role}" is in two team reports, so its people would be counted twice.`); reported.set(role, r.id); }
    } else if (!r.cards?.length) say(at, `${who} has no cards.`);
    once(r.cards, `${at} > cards`, "cards");
    for (const c of r.cards || []) {
      const place = `${at} > cards > ${c.id}`, { perspective, role, state } = (c.counts.where || {}) as Record<string, string | undefined>, states = COUNTABLE[c.counts.of] || [];
      known(sides, perspective, place, `The card ${c.id}`, "the side"); known(roles, role, place, `The card ${c.id}`, "the role");
      if (state !== undefined && !states.includes(state)) say(place, `The card ${c.id} counts "${state}", which would always be 0. Use ${states.length ? `one of: ${states.join(", ")}` : "no state here"}.`);
    }
  }
  const intros = (t.content || []).filter(c => c.type === "intro");
  if (intros.length > 1) say("content", "There are two welcome notes. Keep one.");
  for (const c of t.content || []) {
    const at = `content > ${c.id}`, who = `The text ${c.id}`;
    known(sections, c.section as string | undefined, at, who, "the section");
    if (c.type === "intro" && !(typeof c.text === "string" && c.text.trim())) say(at, "The welcome note has no words. Write some, or remove it.");
    if (c.forLevel !== undefined && !levels.has(c.forLevel as string)) say(at, `${who} is for the level "${c.forLevel}", which isn't one of the score levels.`);
    if (c.forAnswer !== undefined) answerTest({ eq: c.forAnswer as Answer }, at, who);
  }
  return out;
}

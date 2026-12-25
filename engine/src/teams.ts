// Teams side by side, with nobody standing alone. Every number in a team report comes from these columns.
import { asksAbout, opens, questionsNow, waitsFor } from "./asking.ts";
import { groupMinimum } from "./privacy.ts";
import { questionsFor } from "./template.ts";
import { canScore, latestOf, officialOf, percent, scaleFor, scoreOne, topPoints } from "./scores.ts";
import type { Item, Response, Template } from "./types.ts";

export interface Column { ids: string[]; names: string[]; people: Response[]; official?: boolean }
export interface Sum { counts: number[]; total: number; unsure: number; percent: number | null; firm: number | null }

// The template's team reports say which roles belong together. The official form stands by itself, because it speaks for the place.
// A team that is too small is joined with another small team, or with the smallest team that is large enough.
// If there is nobody to join, it is left out and only counted.
export function teamColumns(kit: Template, responses: Response[]): { columns: Column[]; hidden: number; count: number; official: Response | null } {
  const floor = groupMinimum(kit), now = latestOf(responses.filter(r => scoreOne(kit, r.answers, r.stage).complete)), official = officialOf(kit, now);
  const place = (r: { team: string }) => (kit.organization?.teams || []).findIndex(t => t.id === r.team); // the template's own team order settles ties
  const teams = (kit.reports || []).filter(r => r.type === "team-report").sort((a, b) => place(a) - place(b))
    .map((r): Column => ({ ids: [r.id], names: [r.column], people: now.filter(x => x !== official && r.roles.includes(x.role)) })).filter(g => g.people.length);
  const join = (list: Column[]): Column => ({ ids: list.flatMap(g => g.ids), names: list.flatMap(g => g.names), people: list.flatMap(g => g.people) });
  const small = teams.filter(g => g.people.length < floor), columns = teams.filter(g => g.people.length >= floor);
  let hidden = 0;
  if (small.length) {
    const joined = join(small);
    if (joined.people.length >= floor) columns.push(joined);
    else if (columns.length) { const least = columns.reduce((a, b) => (b.people.length < a.people.length ? b : a)); columns.splice(columns.indexOf(least), 1, join([least, joined])); }
    else hidden = joined.people.length;
  }
  if (official) columns.unshift({ ids: ["official"], names: [kit.organization?.roles?.find(r => r.id === official.role)?.label ?? official.role], people: [official], official: true });
  return { columns, hidden, count: columns.reduce((n, g) => n + g.people.length, 0), official };
}

// How many people gave each answer to one question, or null when too few were asked it.
export function tallyOf(kit: Template, column: Column, item: Item): number[] | null {
  if (!canScore(kit, item)) return null;
  const said = column.people.filter(r => !(r.stage && item.hiddenAt?.includes(r.stage)) && (!item.askWhen || questionsNow(kit, r.stage ? { stage: r.stage } : {}, r.answers).some(i => i.id === item.id))).map(r => r.answers[item.id]).filter(v => v !== undefined && v !== null && v !== "");
  return !said.length || (!column.official && said.length < groupMinimum(kit)) ? null : scaleFor(kit, item).options.map(o => said.filter(v => v === o.value).length);
}

// Several columns together. "percent" counts not knowing as nothing in place. "firm" leaves it out, so it never looks like disagreement.
export function sumOf(kit: Template, columns: Column[], item: Item): Sum | null {
  const tallies = columns.map(c => tallyOf(kit, c, item)).filter(t => t !== null);
  if (!tallies.length) return null;
  const scale = scaleFor(kit, item), options = scale.options, top = topPoints(scale), counts = options.map((_, i) => tallies.reduce((n, t) => n + t[i]!, 0));
  let total = 0, asked = 0, sure = 0, got = 0; // "asked" leaves out choices with no points, such as "not applicable"
  options.forEach((o, i) => { const c = counts[i]!; total += c; if (o.points === undefined) return; asked += c; got += c * o.points; if (!o.missing) sure += c; });
  return { counts, total, unsure: total - sure, percent: percent(got, asked * top), firm: percent(got, sure * top) };
}

// The scores of one or more columns: each section, each team's work, each meter, and the total.
export function columnScores(kit: Template, columns: Column[]) {
  const all = kit.items || [];
  const average = (items: Item[]): number | null => { const l = items.map(i => sumOf(kit, columns, i)?.percent).filter(x => typeof x === "number"); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
  // A section with only follow-up questions that nobody was shown is left out, as it is for one person.
  const unseen = (list: Item[]) => list.length > 0 && list.every(i => i.askWhen && !columns.some(c => c.people.some(r => questionsNow(kit, r.stage ? { stage: r.stage } : {}, r.answers).some(q => q.id === i.id))));
  const sections = (kit.sections || []).map(s => { const items = all.filter(i => i.section === s.id); return { id: s.id, name: s.name, weight: s.weight, score: average(items), ...(unseen(items) ? { notAsked: true } : {}) }; });
  const counted = sections.filter(s => !s.notAsked), weights = counted.reduce((n, s) => n + s.weight, 0);
  return {
    sections, overall: weights && counted.every(s => s.score !== null) ? counted.reduce((n, s) => n + s.score! * s.weight, 0) / weights : null,
    teams: (kit.organization?.teams || []).map(t => ({ id: t.id, name: t.label, score: average(all.filter(i => i.team === t.id)) })),
    meters: (kit.measures || []).filter(m => m.items).map(m => ({ id: m.id, name: m.label, score: average(all.filter(i => m.items!.includes(i.id))) })),
  };
}

// ---------- What may leave the server ----------
// The functions above only calculate. This part decides what is shown.

// Everyone gave the same answer, in a group that isn't at least twice the smallest size. Showing it would give away each person's answer (decision D35).
const sameAnswer = (kit: Template, column: Column, sum: Sum): boolean => !column.official && sum.total < 2 * groupMinimum(kit) && Math.max(...sum.counts) === sum.total;

// How many people saw a follow-up question tells what they said before it. So it shows only when every question it waits for shows.
const isHidden = (kit: Template, column: Column, item: Item, sum: Sum | null): boolean => sum !== null && (sameAnswer(kit, column, sum) || (!column.official && leadIsHidden(kit, column, item)));
// Everyone gave the same answer. With several choices, one that everybody ticked says as much.
export const allAlike = (said: unknown[]): boolean => (said.some(Array.isArray) ? (said[0] as unknown[]).some(v => said.every(s => (s as unknown[]).includes(v))) : said.every(v => v === said[0]));
export function leadIsHidden(kit: Template, column: Column, item: Item): boolean {
  if (!item.askWhen) return false;
  const items = new Map((kit.items || []).map(i => [i.id, i])), chain = [item, ...waitsFor(kit, item.id).map(id => items.get(id)).filter(i => i !== undefined)];
  // Two questions at once would show how their answers overlap. And a stage that skips one of them would show what the people in that stage said.
  if (chain.some(i => asksAbout(i.askWhen).length > 1) || column.people.some(r => r.stage && chain.some(i => i.hiddenAt?.includes(r.stage!)))) return true;
  return chain.filter(i => i.askWhen).some(i => {
    const lead = items.get(asksAbout(i.askWhen)[0]!);
    if (!lead) return true;
    if (canScore(kit, lead)) { const sum = sumOf(kit, [column], lead); return !sum || sameAnswer(kit, column, sum); }
    // A question without points has no counts of its own. What shows is how many went on from it.
    const asked = column.people.filter(r => questionsNow(kit, r.stage ? { stage: r.stage } : {}, r.answers).some(q => q.id === lead.id) && r.answers[lead.id] !== undefined && r.answers[lead.id] !== null), on = asked.filter(r => opens(i.askWhen!, r.answers)).length;
    return asked.length < groupMinimum(kit) || (asked.length < 2 * groupMinimum(kit) && (on === 0 || on === asked.length || allAlike(asked.map(r => r.answers[lead.id]))));
  });
}

// A hidden answer must not come back through an average. The average is shown only if every hidden answer could still be at least two different things.
function averageIsSafe(kit: Template, hidden: { item: Item; percent: number }[]): boolean {
  const KEY = 1e6, key = (n: number) => Math.round(n * KEY), total = hidden.reduce((n, h) => n + h.percent, 0);
  const could = hidden.map(h => { const scale = scaleFor(kit, h.item), top = topPoints(scale); return [...new Set(scale.options.filter(o => o.points !== undefined).map(o => key((100 * o.points!) / top)))]; });
  const near = (sums: Set<number>, n: number) => [-2, -1, 0, 1, 2].some(d => sums.has(n + d));
  return hidden.every((_, i) => {
    let sums = new Set([0]);
    could.forEach((values, k) => { if (k !== i) sums = new Set([...sums].flatMap(s => values.map(v => s + v))); });
    return could[i]!.filter(v => near(sums, key(total) - v)).length > 1;
  });
}
function shownScores(kit: Template, column: Column) {
  const all = columnScores(kit, [column]), sums = (kit.items || []).map(item => ({ item, sum: sumOf(kit, [column], item) })).filter(x => x.sum), hiddenIn = (part: (i: Item) => boolean) => sums.filter(x => part(x.item) && isHidden(kit, column, x.item, x.sum));
  const follows = (part: (i: Item) => boolean) => !column.official && (kit.items || []).some(i => part(i) && i.askWhen && leadIsHidden(kit, column, i)); // even that nobody saw it would tell something
  const sections = all.sections.map(s => {
    const hidden = hiddenIn(i => i.section === s.id), counted = hidden.filter(x => x.sum!.percent !== null).map(x => ({ item: x.item, percent: x.sum!.percent! }));
    return !follows(i => i.section === s.id) && (!hidden.length || (!hidden.some(h => h.item.askWhen) && counted.length === hidden.length && averageIsSafe(kit, counted))) ? s : { id: s.id, name: s.name, weight: s.weight, score: null };
  });
  return {
    sections, overall: sections.every(s => s.score !== null || ("notAsked" in s && s.notAsked)) ? all.overall : null,
    // These cut across the sections, so together they could be combined. They are shown only when nothing inside them is hidden.
    teams: all.teams.map(t => (follows(i => i.team === t.id) || hiddenIn(i => i.team === t.id).length ? { ...t, score: null } : t)),
    meters: all.meters.map(m => (follows(i => (kit.measures || []).find(x => x.id === m.id)!.items!.includes(i.id)) || hiddenIn(i => (kit.measures || []).find(x => x.id === m.id)!.items!.includes(i.id)).length ? { ...m, score: null } : m)),
  };
}

// Everything a team report may show. It holds counts and averages only:
// no person, no name, no note and no single form, except the official one, which speaks for the place.
// Every report gets this same object, so no two reports can be compared to work out who said what.
export function teamFacts(kit: Template, responses: Response[]) {
  const { columns, hidden, count, official } = teamColumns(kit, responses), people = columns.flatMap(c => c.people);
  const asked = new Set(people.map(p => JSON.stringify(questionsFor(kit, { stage: p.stage }).map(i => [i.id, i.text]))));
  const { overall, level, reasons } = official ? scoreOne(kit, official.answers, official.stage) : { overall: null, level: null, reasons: [] };
  const items = (kit.items || []).map(item => {
    const each = columns.map(c => { const sum = sumOf(kit, [c], item); return isHidden(kit, c, item, sum) ? null : sum; });
    // "Everyone" adds up only what is shown, so nothing hidden can be found by subtracting.
    return { id: item.id, columns: each, everyone: sumOf(kit, columns.filter((_, n) => each[n]), item) };
  }).filter(i => i.everyone);
  const mean = (ids: (string | undefined)[]) => { const list = items.filter(i => ids.includes(i.id)).map(i => i.everyone!.percent).filter(p => p !== null); return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null; };
  const inSection = (id: string) => (kit.items || []).filter(i => i.section === id).map(i => i.id);
  return {
    count, hidden, mixedStages: asked.size > 1,
    official: official ? { role: official.role, date: official.date, stage: official.stage ?? null, overall, level, reasons } : null,
    columns: columns.map(c => ({ names: c.names, count: c.people.length, official: c.official === true, scores: shownScores(kit, c) })),
    everyone: { sections: (kit.sections || []).map(s => ({ id: s.id, name: s.name, score: mean(inSection(s.id)) })) },
    items,
  };
}

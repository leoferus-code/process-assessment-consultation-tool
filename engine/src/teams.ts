// Teams side by side, with nobody standing alone. Every number in a team report comes from these columns.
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
  const said = column.people.filter(r => !(r.stage && item.hiddenAt?.includes(r.stage))).map(r => r.answers[item.id]).filter(v => v !== undefined && v !== null && v !== "");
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
  const sections = (kit.sections || []).map(s => ({ id: s.id, name: s.name, weight: s.weight, score: average(all.filter(i => i.section === s.id)) }));
  const weights = sections.reduce((n, s) => n + s.weight, 0);
  return {
    sections, overall: weights && sections.every(s => s.score !== null) ? sections.reduce((n, s) => n + s.score! * s.weight, 0) / weights : null,
    teams: (kit.organization?.teams || []).map(t => ({ id: t.id, name: t.label, score: average(all.filter(i => i.team === t.id)) })),
    meters: (kit.measures || []).filter(m => m.items).map(m => ({ id: m.id, name: m.label, score: average(all.filter(i => m.items!.includes(i.id))) })),
  };
}

// Everything a team report may show, ready to leave the server. It holds counts and averages only:
// no person, no name, no note and no single form, except the official one, which speaks for the place.
// Every report gets this same object, so no two reports can be compared to work out who said what.
export function teamFacts(kit: Template, responses: Response[]) {
  const { columns, hidden, count, official } = teamColumns(kit, responses), people = columns.flatMap(c => c.people);
  const asked = new Set(people.map(p => JSON.stringify(questionsFor(kit, { stage: p.stage }).map(i => [i.id, i.text]))));
  const about = (c: Column) => ({ names: c.names, count: c.people.length, official: c.official === true });
  const { overall, level, reasons } = official ? scoreOne(kit, official.answers, official.stage) : { overall: null, level: null, reasons: [] };
  return {
    count, hidden, mixedStages: asked.size > 1,
    official: official ? { role: official.role, date: official.date, stage: official.stage ?? null, overall, level, reasons } : null,
    columns: columns.map(c => ({ ...about(c), scores: columnScores(kit, [c]) })),
    everyone: columnScores(kit, columns),
    items: (kit.items || []).map(i => ({ id: i.id, columns: columns.map(c => sumOf(kit, [c], i)), everyone: sumOf(kit, columns, i) })).filter(i => i.everyone),
  };
}

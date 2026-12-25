// What people answered, for questions without a score: counts for choices, an average for numbers. The same group rules as a team report.
import { questionsNow } from "./asking.ts";
import { groupMinimum } from "./privacy.ts";
import { latestOf } from "./scores.ts";
import { canScore } from "./scores.ts";
import { leadIsHidden, teamColumns } from "./teams.ts";
import { levelRule, scaleOf } from "./template.ts";
import type { Column } from "./teams.ts";
import type { Answer, Item, Response, Template } from "./types.ts";

export interface Counted1 { answered: number; counts: { value: Answer; label: string; count: number }[] | null; average: number | null }
export interface AnswerFacts { count: number; hidden: number; columns: { names: string[]; count: number }[]; items: { id: string; columns: (Counted1 | null)[]; everyone: Counted1 | null }[] }

// Groups by role, where the project has them. A group that is too small joins another one, and if there is nobody to join, it is only counted.
function groupsOf(kit: Template, responses: Response[]): { columns: Column[]; hidden: number } {
  // A project with scores has team reports. The groups must be exactly the same there and here, or one could be subtracted from the other.
  if (levelRule(kit)) { const { columns, hidden } = teamColumns(kit, responses); return { columns: columns.filter(c => !c.official), hidden }; }
  const floor = groupMinimum(kit), now = latestOf(responses), reports = (kit.reports || []).filter(r => r.type === "team-report");
  const roles = reports.length ? reports.map(r => ({ id: r.id, name: r.column, has: (x: Response) => r.roles.includes(x.role) })) : (kit.organization?.roles || []).map(r => ({ id: r.id, name: r.label, has: (x: Response) => x.role === r.id }));
  if (!roles.length) return now.length >= floor ? { columns: [{ ids: ["all"], names: [], people: now }], hidden: 0 } : { columns: [], hidden: now.length };
  const placed = roles.map((r): Column => ({ ids: [r.id], names: [r.name], people: now.filter(r.has) })), rest = now.filter(x => !roles.some(r => r.has(x))); if (rest.length) placed.push({ ids: ["other"], names: ["Other"], people: rest });
  const teams = placed.filter(c => c.people.length), join = (list: Column[]): Column => ({ ids: list.flatMap(g => g.ids), names: list.flatMap(g => g.names), people: list.flatMap(g => g.people) }), small = teams.filter(c => c.people.length < floor), columns = teams.filter(c => c.people.length >= floor);
  if (!small.length) return { columns, hidden: 0 };
  const joined = join(small);
  if (joined.people.length >= floor) return { columns: [...columns, joined], hidden: 0 };
  if (!columns.length) return { columns: [], hidden: joined.people.length };
  const least = columns.reduce((a, b) => (b.people.length < a.people.length ? b : a)); columns.splice(columns.indexOf(least), 1, join([least, joined]));
  return { columns, hidden: 0 };
}
const saidIn = (kit: Template, column: Column, item: Item) => column.people.filter(r => questionsNow(kit, r.stage ? { stage: r.stage } : {}, r.answers).some(i => i.id === item.id)).map(r => r.answers[item.id] as unknown).filter(v => v !== undefined && v !== null && v !== "");
function counted(kit: Template, item: Item, said: unknown[]): Counted1 {
  if (item.type === "number") return { answered: said.length, counts: null, average: (said as number[]).reduce((a, b) => a + b, 0) / said.length };
  if (item.type === "date") return { answered: said.length, counts: null, average: null };
  return { answered: said.length, average: null, counts: (scaleOf(kit, item)?.options || []).map(o => ({ value: o.value, label: o.label ?? String(o.value), count: said.filter(v => (Array.isArray(v) ? v.includes(o.value) : v === o.value)).length })) };
}
export function answerFacts(kit: Template, responses: Response[]): AnswerFacts {
  const floor = groupMinimum(kit), { columns, hidden } = groupsOf(kit, responses);
  // Everyone in a group that isn't at least twice the smallest size gave the same answer. Showing it would give away each person's (decision D35).
  // With several choices, one that everybody ticked says as much.
  const alike = (said: unknown[]) => (said.some(Array.isArray) ? (said[0] as Answer[]).some(v => said.every(s => (s as Answer[]).includes(v))) : said.every(v => v === said[0]));
  const shows = (c: Column, item: Item, said: unknown[]) => said.length >= floor && !(said.length < 2 * floor && alike(said)) && !leadIsHidden(kit, c, item);
  return {
    count: columns.reduce((n, c) => n + c.people.length, 0), hidden, columns: columns.map(c => ({ names: c.names, count: c.people.length })),
    // What has points is in the team reports already.
    items: (kit.items || []).filter(i => i.type !== "text" && !(levelRule(kit) && canScore(kit, i))).map(item => {
      const each = columns.map(c => { const said = saidIn(kit, c, item); return shows(c, item, said) ? said : null; }), all = each.filter(s => s !== null).flat();
      return { id: item.id, columns: each.map(s => (s ? counted(kit, item, s) : null)), everyone: all.length ? counted(kit, item, all) : null };
    }),
  };
}

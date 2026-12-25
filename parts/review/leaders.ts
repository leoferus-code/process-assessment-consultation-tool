// Totals for people who may see numbers and no names. A count, a due date or a task can give someone away, so only averages over enough people leave this file,
// worked out by the engine's own privacy functions. Finished work and proven improvement are two numbers.
import { mayFollow, PRIVACY_FLOOR, totalsBy } from "../../engine/src/index.ts";
import type { Counted, Kept } from "../../engine/src/index.ts";

export interface PersonWork { who: string; groups: Record<string, string>; tasks: number; finished: number; improved: number } // about one person: how many tasks, how many finished, and how many with evidence of improvement
interface Work extends Kept { tasks: number; finished: number; improved: number }
export interface Shown { finished: number; improved: number; people: number } // in percent of the people: finished everything agreed, and got better at something
export interface LeadersView { everyone: Shown | null; splits: { by: string; groups: ({ name: string } & (Shown | { hidden: true }))[] }[] }

// One yes or no for each person, so everyone weighs the same whatever the number of tasks: is everything finished, and is there evidence that something got better?
const all = (w: PersonWork) => (w.finished === w.tasks ? 100 : 0), some = (w: PersonWork) => (w.improved > 0 ? 100 : 0);
// The third look is the difference. If nobody had one, a reader would know that whoever finished also got better.
const LOOKS: ((w: PersonWork) => Counted)[] = [
  w => ({ value: all(w), groups: w.groups, ends: [0, 100], levels: [0, 100] }), w => ({ value: some(w), groups: w.groups, ends: [0, 100], levels: [0, 100] }), w => ({ value: all(w) - some(w), groups: w.groups, ends: [-100, 100], levels: [-100, 0, 100] }),
];
const sound = (w: PersonWork) => Number.isInteger(w.tasks) && w.tasks > 0 && [w.finished, w.improved].every(n => Number.isInteger(n) && n >= 0 && n <= w.tasks);

export function leadersView(work: PersonWork[], minimum?: number): LeadersView {
  const people = work.filter(sound), splits = [...new Set(people.flatMap(p => Object.keys(p.groups)))].sort(), looks = LOOKS.map(look => totalsBy(people.map(look), splits, minimum)), round = (n: number) => Math.round(n);
  if (new Set(people.map(p => p.who)).size !== people.length) throw new Error("Each person counts once");
  if (looks.some(l => !l.everyone)) return { everyone: null, splits: [] };
  // A group shows only if it is safe in all three. Showing fewer groups than are safe never tells more.
  return {
    everyone: { finished: round(looks[0]!.everyone!.average), improved: round(looks[1]!.everyone!.average), people: people.length },
    splits: splits.map((by, s) => ({ by, groups: looks[0]!.splits[s]!.groups.map(g => { const each = looks.map(l => l.splits[s]!.groups.find(x => x.name === g.name)!); return each.every(x => "count" in x) ? { name: g.name, finished: round((each[0] as { average: number }).average), improved: round((each[1] as { average: number }).average), people: (each[0] as { count: number }).count } : { name: g.name, hidden: true as const }; }) })),
  };
}

// Tasks are finished one at a time. Someone who looks each day would see whose it was. So the numbers move on only when enough people changed, in every group.
export type Look = Work[];
const keep = (w: PersonWork): Omit<Work, "value"> => ({ ...w, key: JSON.stringify([w.who, all(w), some(w), Object.entries(w.groups).sort()]) });
// A look as it was saved, ready to be compared with a new one.
export const lookOf = (work: PersonWork[]): Look => work.map(w => ({ ...keep(w), value: 0 }));
export function nextLook(earlier: Look[], work: PersonWork[], minimum?: number): Look | null {
  const people = work.filter(sound), floor = Math.max(PRIVACY_FLOOR, minimum ?? 0), ok = LOOKS.every(look => { const as = (list: PersonWork[]): Kept[] => list.map(w => ({ ...keep(w), ...look(w) })); return mayFollow(earlier.map(as), as(people), floor); });
  return ok ? lookOf(people) : null;
}

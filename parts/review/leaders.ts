// Two numbers about the whole project, for people who may see totals and no names: how many finished everything, and how many got better at something.
//
// The reader may know this file, who is in the project, and every page they ever saw. What protects one person then:
// 1. People come in only in groups of at least GROUP(smallest). From then on they stay in, also when they leave. So nobody can subtract one person.
// 2. When the numbers move on depends on the calendar alone: with the first look in a new month. That a number did or didn't move says nothing about when somebody finished.
// 3. A number is one of three words. The lowest and the highest always leave room for several people.
// In a group that came in together, nobody differs from the others in anything the reader can see. So whatever can be worked out is true for all of them at once, never for one.
// That a group agrees may show, when it is at least twice the smallest group (decision D35).
import { PRIVACY_FLOOR } from "../../engine/src/index.ts";

export interface PersonWork { who: string; tasks: number; finished: number; improved: number } // about one person: how many tasks, how many finished, and how many with evidence of improvement
export interface Kept { who: string; batch: number; done: boolean; better: boolean } // batch: the group this person came in with
export type Level = "few" | "half" | "most";
export interface LeadersView { done: Level; better: Level }

// Twice the smallest group, and two more: so the words still leave room when a reader knows about themself.
export const GROUP = (minimum?: number): number => 2 * Math.max(PRIVACY_FLOOR, minimum ?? 0) + 2;
export function levelOf(yes: number, of: number, minimum?: number): Level { const edge = Math.max(Math.max(PRIVACY_FLOOR, minimum ?? 0), Math.floor(of / 3)); return yes <= edge ? "few" : yes >= of - edge ? "most" : "half"; }
const sound = (w: PersonWork) => Number.isInteger(w.tasks) && w.tasks > 0 && [w.finished, w.improved].every(n => Number.isInteger(n) && n >= 0 && n <= w.tasks);

// Works out what the next month starts with. Whoever is new waits until enough others are new too. Whoever has no tasks any more keeps what was last known.
export function nextMonth(kept: Kept[], work: PersonWork[], minimum?: number): Kept[] {
  const people = work.filter(sound), now = new Map(people.map(w => [w.who, { done: w.finished === w.tasks, better: w.improved > 0 }]));
  if (now.size !== people.length) throw new Error("Each person counts once");
  const known = new Set(kept.map(k => k.who)), fresh = people.filter(w => !known.has(w.who)), batch = 1 + Math.max(0, ...kept.map(k => k.batch));
  return [...kept.map(k => ({ ...k, ...now.get(k.who) })), ...(fresh.length >= GROUP(minimum) ? fresh.map(w => ({ who: w.who, batch, ...now.get(w.who)! })) : [])];
}
export function leadersView(kept: Kept[], minimum?: number): LeadersView | null {
  const count = (yes: (k: Kept) => boolean) => levelOf(kept.filter(yes).length, kept.length, minimum);
  return kept.length < GROUP(minimum) ? null : { done: count(k => k.done), better: count(k => k.better) };
}
// The numbers move on with the first look in a new month. Before there are any, every look may bring the first ones.
export const isDue = (taken: string | null, today: string): boolean => taken === null || taken.slice(0, 7) < today.slice(0, 7);

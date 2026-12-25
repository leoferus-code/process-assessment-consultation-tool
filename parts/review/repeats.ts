// Requests for help that keep coming back in several places. That points to equipment, a room or a standard, not to one person.
// Small groups stay hidden, and no number is exact: like themes, it says "at least".
import { PRIVACY_FLOOR } from "../../engine/src/index.ts";

export interface Heard { place?: string; people: string[]; asked: { item: string; type: string; who: string }[] } // one finished round, in the order they were released: who took part, and who asked for what
export interface Repeat { item: string; type: string; atLeast: number; places: string[] } // places: only those where enough different people asked

// A round can be about one person. Whoever looks before and after it would see that this person asked. So rounds count only in steps of enough different people.
function steady(rounds: Heard[], step: number): Heard[] {
  let sure = 0, now = new Set<string>();
  rounds.forEach((r, n) => { for (const p of r.people) now.add(p); if (now.size >= step) { sure = n + 1; now = new Set(); } });
  return rounds.slice(0, sure);
}
// Each place counts by itself, and a request shows only once two places can be named. A line such as "in several places, but we can't say which" would point at whoever is alone in one.
export function comingBack(rounds: Heard[], minimum?: number): Repeat[] {
  const floor = Math.max(PRIVACY_FLOOR, minimum ?? 0), step = 2 * floor, name = (a: { item: string; type: string }) => JSON.stringify([a.item, a.type]), found = new Map<string, string[]>();
  for (const place of [...new Set(rounds.flatMap(r => (r.place === undefined ? [] : [r.place])))].sort()) {
    const some = steady(rounds.filter(r => r.place === place), step), who = new Map<string, Set<string>>();
    for (const a of some.flatMap(r => r.asked)) who.set(name(a), (who.get(name(a)) ?? new Set()).add(a.who));
    for (const [k, people] of who) if (people.size >= floor) found.set(k, [...(found.get(k) ?? []), place]);
  }
  // In the order of the questions. An order by size would give the sizes away.
  return [...found].filter(([, places]) => places.length > 1).map(([k, places]): Repeat => { const [item, type] = JSON.parse(k) as [string, string]; return { item, type, atLeast: floor, places }; }).sort((a, b) => (a.item + a.type < b.item + b.type ? -1 : 1));
}

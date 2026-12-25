// Requests for help that keep coming back in several places. That points to equipment, a room or a standard, not to one person.
// Small groups stay hidden, and no number is exact: like themes, it says "at least".
import { PRIVACY_FLOOR } from "../../engine/src/index.ts";

export interface Asked { item: string; type: string; who: string; place?: string; closed: boolean } // who: the person. place: one group they belong to. closed: that round is over
export interface Repeat { item: string; type: string; atLeast: number; places: string[] } // places: only those where enough different people asked

// "people" says how many people could have asked in each place. Without it, no place is named.
export function comingBack(asked: Asked[], minimum?: number, people: Record<string, number> = {}): Repeat[] {
  const floor = Math.max(PRIVACY_FLOOR, minimum ?? 0), all = new Map<string, Asked[]>();
  // While a round is open, a new line would show who sent their form just now.
  for (const a of asked) if (a.closed) { const k = JSON.stringify([a.item, a.type]); all.set(k, [...(all.get(k) ?? []), a]); }
  const heads = (list: Asked[]) => new Set(list.map(a => a.who)).size, everyone = Object.values(people).reduce((n, x) => n + x, 0);
  // Everyone in a small group asked for the same: then each of them is known to have asked (decision D35).
  const tells = (asking: number, could: number | undefined) => asking < floor || could === undefined || (asking >= could && asking < 2 * floor);
  return [...all.values()].flatMap((list): Repeat[] => {
    const places = new Set(list.flatMap(a => (a.place === undefined ? [] : [a.place])));
    if (places.size < 2 || heads(list) < floor || (Object.keys(people).length > 0 && tells(heads(list), everyone))) return [];
    const named = [...places].filter(p => !tells(heads(list.filter(a => a.place === p)), Object.hasOwn(people, p) ? people[p] : undefined));
    return [{ item: list[0]!.item, type: list[0]!.type, atLeast: floor, places: named.sort() }];
  // The order is by question. An order by size would give the sizes away.
  }).sort((a, b) => (a.item + a.type < b.item + b.type ? -1 : 1));
}

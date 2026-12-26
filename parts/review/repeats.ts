// Requests for help that keep coming back in several places. That points to equipment, a room or a standard, not to one person.
// Only for people who may read these requests themselves. For anybody else, a line that shows up or goes away could point at one person, and no simple rule keeps that apart.

export interface Heard { item: string; type: string; title: string; who: string; places: { by: string; name: string }[] }
export interface Repeat { title: string; type: string; people: number; places: string[] }

// The same request, from at least two people and in at least two places. A place is one group of a round, such as a town or a course.
export function comingBack(heard: Heard[]): Repeat[] {
  const all = new Map<string, Heard[]>(); for (const h of heard) { const k = JSON.stringify([h.item, h.type]); all.set(k, [...(all.get(k) ?? []), h]); }
  return [...all.values()].flatMap((list): Repeat[] => {
    const people = new Set(list.map(h => h.who)).size, by = [...new Set(list.flatMap(h => h.places.map(p => p.by)))].map(by => [...new Set(list.flatMap(h => h.places.filter(p => p.by === by).map(p => p.name)))].sort()).sort((a, b) => b.length - a.length)[0] ?? [];
    return people > 1 && by.length > 1 ? [{ title: list[0]!.title, type: list[0]!.type, people, places: by }] : [];
  }).sort((a, b) => b.people - a.people || (a.title < b.title ? -1 : 1));
}

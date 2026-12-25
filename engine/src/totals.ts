// Totals by group, for people who may see numbers but no names. All the ways of splitting are worked out together,
// so asking for one split after another never shows more than asking once.
import { PRIVACY_FLOOR } from "./privacy.ts";

export interface Counted { value: number; groups: Record<string, string> } // one person or place, and the groups it belongs to
export interface Total { name: string; count: number; average: number }
export interface Breakdown { everyone: Total | null; splits: { by: string; shown: boolean; groups: (Total | { name: string; hidden: true })[] }[] }

const HAIR = 1e-9, MOST_TRIES = 50000, PRIME = 67108859;
const average = (list: Counted[]) => list.reduce((n, p) => n + p.value, 0) / list.length;
// Too few people, or everyone the same in a group that isn't at least twice the smallest size (decision D35).
function tellsTooMuch(list: Counted[], floor: number): boolean {
  return list.length < floor || (list.length < 2 * floor && list.every(p => Math.abs(p.value - list[0]!.value) < HAIR));
}

const power = (b: number, e: number) => { let out = 1; for (b %= PRIME; e; e = Math.floor(e / 2)) { if (e % 2) out = (out * b) % PRIME; b = (b * b) % PRIME; } return out; };
// Solves the sums, step by step. Gives the solved rows and the column each one settles.
function solve(rows: number[][]): { rows: number[][]; settled: number[] } {
  const m = rows.map(r => [...r]), settled: number[] = [];
  for (let c = 0; c < (m[0]?.length ?? 0) && settled.length < m.length; c++) {
    const r = settled.length, at = m.findIndex((row, i) => i >= r && row[c] !== 0);
    if (at < 0) continue;
    [m[r], m[at]] = [m[at]!, m[r]!];
    const inverse = power(m[r]![c]!, PRIME - 2), lead = m[r]!.map(v => (v * inverse) % PRIME);
    m[r] = lead;
    for (let i = 0; i < m.length; i++) if (i !== r && m[i]![c]) { const f = m[i]![c]!; m[i] = m[i]!.map((v, k) => (v - ((f * lead[k]!) % PRIME) + PRIME) % PRIME); }
    settled.push(c);
  }
  return { rows: m, settled };
}
// Could adding and subtracting these totals single out fewer people than the smallest group? If that takes too long to prove, the answer is no, not safe.
// The same goes for a group up to twice that size in which everyone got the same: its sum alone would show what each of them got (decision D35).
// People who are in exactly the same totals form one cell, because nobody can tell them apart. "who" joins two results about one person.
function safeTogether<P extends Counted>(sets: P[][], people: P[], floor: number, who: (p: P) => unknown = p => p): boolean {
  const cells = new Map<string, { row: number[]; who: Set<unknown>; values: number[] }>(), inside = sets.map(s => new Set(s));
  for (const p of people) { const row = inside.map(s => (s.has(p) ? 1 : 0)), key = row.join(""); if (!row.some(Boolean)) continue; if (!cells.has(key)) cells.set(key, { row, who: new Set(), values: [] }); cells.get(key)!.who.add(who(p)); cells.get(key)!.values.push(p.value); }
  const list = [...cells.values()], { rows, settled } = solve(sets.map((_, s) => list.map(c => c.row[s]!))), free = list.map((_, i) => i).filter(i => !settled.includes(i));
  // What the totals leave open, for each cell. A few cells can be singled out exactly when their open parts cancel out.
  const open = list.map((_, i) => { const r = settled.indexOf(i); return r < 0 ? free.map(f => (f === i ? 1 : 0)) : free.map(f => (PRIME - rows[r]![f]!) % PRIME); });
  let tries = 0, safe = true;
  const alike = (chosen: number[]) => { const all = chosen.flatMap(i => list[i]!.values); return all.every(v => Math.abs(v - all[0]!) < HAIR); };
  const look = (from: number, chosen: number[], has: Set<unknown>): void => {
    for (let i = from; i < list.length && safe; i++) {
      const together = new Set([...has, ...list[i]!.who]);
      const next = [...chosen, i];
      if (together.size >= 2 * floor || (together.size >= floor && !alike(next))) continue;
      if (++tries > MOST_TRIES || solve(next.map(n => open[n]!)).settled.length < next.length) { safe = false; return; }
      look(i + 1, next, together);
    }
  };
  look(0, [], new Set());
  return safe;
}

// The groups a reader sees, as lists of people.
function shownSets<P extends Counted>(people: P[], splits: string[], floor: number): P[][] {
  const b = totalsBy(people, splits, floor);
  return [...(b.everyone ? [people] : []), ...b.splits.flatMap(s => s.groups.flatMap(g => ("count" in g ? [people.filter(p => p.groups[s.by] === g.name)] : [])))];
}
// Someone who looks before and after a change can subtract. New totals may follow only if that shows nobody, in any group.
// "key" is one result. "who" is the person or place it is about, so a changed result still counts as one.
export interface Kept extends Counted { key: string; who: string }
export function mayFollow(earlier: Kept[][], next: Kept[], minimum?: number): boolean {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0), before = earlier.at(-1);
  if (next.length < floor) return false;
  if (!before) return true;
  const splits = [...new Set([...earlier.flat(), ...next].flatMap(p => Object.keys(p.groups)))].sort(), was = new Set(before.map(p => p.key)), is = new Set(next.map(p => p.key)), moved = [...next.filter(p => !was.has(p.key)), ...before.filter(p => !is.has(p.key))];
  const enough = (list: Kept[]) => { const n = new Set(list.map(p => p.who)).size; return n === 0 || n >= floor; };
  if (!moved.length || !enough(moved)) return false;
  for (const by of splits) for (const name of new Set(moved.map(p => p.groups[by]))) if (name !== undefined && !enough(moved.filter(p => p.groups[by] === name))) return false;
  const all = new Map([...earlier.flat(), ...next].map(p => [p.key, p])), same = (list: Kept[]) => list.map(p => all.get(p.key)!);
  return safeTogether([...earlier, next].flatMap(list => shownSets(same(list), splits, floor)), [...all.values()], floor, p => p.who);
}

export function totalsBy(people: Counted[], splits: string[], minimum?: number): Breakdown {
  const floor = Math.max(PRIVACY_FLOOR, minimum || 0);
  if (tellsTooMuch(people, floor)) return { everyone: null, splits: splits.map(by => ({ by, shown: false, groups: [] })) };
  const total = (name: string, list: Counted[]): Total => ({ name, count: list.length, average: average(list) }), published = [people];
  return {
    everyone: total("", people),
    splits: splits.map(by => {
      const groups = new Map<string, Counted[]>(), rest = people.filter(p => p.groups[by] === undefined);
      for (const p of people) if (p.groups[by] !== undefined) groups.set(p.groups[by], [...(groups.get(p.groups[by]) || []), p]);
      const hidden = new Set([...groups].filter(([, list]) => tellsTooMuch(list, floor)).map(([name]) => name)), leftOut = () => [...rest, ...[...hidden].flatMap(name => groups.get(name)!)];
      // What is left out can be worked out from the total, so together it must be a safe group too.
      while (leftOut().length && tellsTooMuch(leftOut(), floor)) {
        const next = [...groups].filter(([name]) => !hidden.has(name)).sort((a, b) => a[1].length - b[1].length)[0];
        if (!next) break;
        hidden.add(next[0]);
      }
      const visible = [...groups].filter(([name]) => !hidden.has(name)).map(([, list]) => list), shown = visible.length > 0 && safeTogether([...published, ...visible], people, floor);
      if (shown) published.push(...visible);
      const names = [...groups.keys()].sort();
      return { by, shown, groups: names.map(name => (shown && !hidden.has(name) ? total(name, groups.get(name)!) : { name, hidden: true as const })) };
    }),
  };
}

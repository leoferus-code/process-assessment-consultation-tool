// Totals by group, for people who may see numbers but no names. All the ways of splitting are worked out together,
// so asking for one split after another never shows more than asking once.
import { PRIVACY_FLOOR } from "./privacy.ts";

// One person or place, and the groups it belongs to. "ends" are the lowest and highest result it could have had. "levels" are all the results it could have had, when they are few.
// "kind" is for ends that are only an estimate: people of one kind had the same questions, so the lowest and highest result among them count as ends too.
export interface Counted { value: number; groups: Record<string, string>; ends?: [number, number]; levels?: number[]; kind?: string }
export interface Total { name: string; count: number; average: number }
export interface Breakdown { everyone: Total | null; splits: { by: string; shown: boolean; groups: (Total | { name: string; hidden: true })[] }[] }

const HAIR = 1e-9, MOST_TRIES = 50000, PRIME = 67108859;
const average = (list: Counted[]) => list.reduce((n, p) => n + p.value, 0) / list.length;
// At which end of the scale a result is: -1 the lowest, 1 the highest, 0 neither. Without known ends, the lowest and highest result there is count as the ends.
const ownEnd = (p: Counted) => (!p.ends ? 0 : p.value <= p.ends[0] + HAIR ? -1 : p.value >= p.ends[1] - HAIR ? 1 : 0);
function endOf<P extends Counted>(people: P[]): (p: P) => number {
  const seen = new Map<string, [number, number]>(), name = (p: P) => (p.ends ? p.kind : "");
  for (const p of people) { const k = name(p); if (k !== undefined) { const [a, b] = seen.get(k) || [Infinity, -Infinity]; seen.set(k, [Math.min(a, p.value), Math.max(b, p.value)]); } }
  return p => { const own = ownEnd(p), k = name(p); if (own || k === undefined) return own; const [low, high] = seen.get(k)!; return p.value <= low + HAIR ? -1 : p.value >= high - HAIR ? 1 : 0; };
}
const agree = (list: Counted[]) => list.every(p => Math.abs(p.value - list[0]!.value) < HAIR) || [-1, 1].some(e => list.every(p => ownEnd(p) === e));
// Too few people, or everyone the same in a group that isn't at least twice the smallest size (decision D35).
function tellsTooMuch(list: Counted[], floor: number): boolean {
  return list.length < floor || (list.length < 2 * floor && agree(list));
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
// Which cells does a sum give away by being as low or as high as it can get? "ends" says where each cell is: wholly at the lowest (-1) or highest (1), or not (0).
// Such a sum is a way of adding and subtracting totals that counts only cells at the highest up, and only cells at the lowest down. This finds every cell in any of them,
// as a linear program (simplex, Bland's rule). If it takes too long, every cell at an end counts as given away, which is the careful answer.
const MOST_PIVOTS = 4000, TINY = 1e-7;
function givenAway(rows: number[][], ends: number[]): boolean[] {
  const no = ends.map(() => false), at = ends.flatMap((e, i) => (e ? [i] : [])), order = [...ends.flatMap((e, i) => (e ? [] : [i])), ...at], inner = ends.length - at.length;
  if (!at.length) return no;
  // Take out everything that isn't at an end. What is left are the sums that count only cells at an end.
  const m = rows.map(r => order.map(i => r[i]!)); let used = 0; const sums: number[][] = [];
  for (let col = 0; col < order.length && used < m.length; col++) {
    let best = used; for (let k = used; k < m.length; k++) if (Math.abs(m[k]![col]!) > Math.abs(m[best]![col]!)) best = k;
    if (Math.abs(m[best]![col]!) < TINY) continue;
    [m[used], m[best]] = [m[best]!, m[used]!];
    const lead = m[used]!, by = lead[col]!; for (let k = 0; k < lead.length; k++) lead[k]! /= by;
    for (let k = 0; k < m.length; k++) { const f = m[k]![col]!; if (k !== used && Math.abs(f) > 1e-12) for (let q = 0; q < lead.length; q++) m[k]![q]! -= f * lead[q]!; }
    if (col >= inner) sums.push(lead);
    used++;
  }
  if (!sums.length) return no;
  // Find weights for those sums, up or down, so that as many cells as possible (t, from 0 to 1) count in their own direction and none against it.
  const n = at.length, d = sums.length, width = n + 2 * d, table: number[][] = [], basis: number[] = [];
  at.forEach((cell, k) => { const g = sums.map(x => ends[cell]! * x[inner + k]!), row = new Array<number>(width + 2 * n + 1).fill(0); row[k] = 1; g.forEach((v, q) => { row[n + q] = -v; row[n + d + q] = v; }); row[width + k] = 1; basis.push(width + k); table.push(row); });
  at.forEach((_, k) => { const row = new Array<number>(width + 2 * n + 1).fill(0); row[k] = 1; row[width + n + k] = 1; row[width + 2 * n] = 1; basis.push(width + n + k); table.push(row); });
  const goal = new Array<number>(width + 2 * n + 1).fill(0); for (let k = 0; k < n; k++) goal[k] = 1;
  const last = width + 2 * n;
  for (let pivots = 0; ; pivots++) {
    if (pivots > MOST_PIVOTS) return ends.map(Boolean);
    const into = goal.findIndex((v, k) => k < last && v > TINY);
    if (into < 0) break;
    let out = -1, least = Infinity;
    table.forEach((row, k) => { if (row[into]! > TINY) { const q = row[last]! / row[into]!; if (q < least - 1e-12 || (q < least + 1e-12 && basis[k]! < basis[out]!)) { least = q; out = k; } } });
    if (out < 0) return ends.map(Boolean);
    const lead = table[out]!, by = lead[into]!; for (let k = 0; k <= last; k++) lead[k]! /= by;
    for (const row of [...table, goal]) { const f = row[into]!; if (row !== lead && f !== 0) for (let k = 0; k <= last; k++) row[k]! -= f * lead[k]!; }
    basis[out] = into;
  }
  const t = new Array<number>(n).fill(0); basis.forEach((b, k) => { if (b < n) t[b] = table[k]![last]!; });
  return ends.map((e, i) => e !== 0 && t[at.indexOf(i)]! > TINY);
}
// With only a few possible results, such as 1 to 4, there are fewer ways to reach the same totals. So for each person, this looks for another way to reach
// them all, in which that person got something else. If one person's result changes, somebody else in the same total has to make up for it, and so on.
// It answers no when it can't find one, which is the careful answer.
const MOST_STEPS = 3000, MOST_DEEP = 10;
function everyoneCouldDiffer<P extends Counted>(sets: Set<P>[], people: P[]): boolean {
  if (!people.some(p => p.levels)) return true;
  const inSets = new Map(people.map(p => [p, sets.flatMap((s, k) => (s.has(p) ? [k] : []))] as const)), members = sets.map(s => people.filter(p => s.has(p)));
  const could = (p: P, to: number) => (p.levels ? p.levels.some(v => Math.abs(v - to) < 1e-7) : !p.ends || (to >= p.ends[0] - HAIR && to <= p.ends[1] + HAIR)), done = new Set<P>();
  for (const first of people) {
    if (done.has(first) || !inSets.get(first)!.length) continue;
    const off = sets.map(() => 0), moved = new Map<P, number>(); let steps = 0;
    const move = (p: P, by: number) => { for (const k of inSets.get(p)!) off[k]! += by; };
    const settle = (deep: number): boolean => {
      // The total with the fewest people that could make up for it goes first.
      let options: P[] | null = null, by = 0;
      for (let k = 0; k < sets.length; k++) if (Math.abs(off[k]!) > 1e-7) { const list = members[k]!.filter(p => !moved.has(p) && could(p, p.value - off[k]!)); if (!options || list.length < options.length) { options = list; by = -off[k]!; } if (!list.length) return false; }
      if (!options) return true;
      if (deep >= MOST_DEEP) return false;
      // People in the same totals can stand in for each other. Those who put the most totals right go first.
      const tried = new Set<string>(), rank = (p: P) => inSets.get(p)!.reduce((n, k) => n + (Math.abs(off[k]! + by) < 1e-7 ? 1 : Math.abs(off[k]!) < 1e-7 ? -1 : 0), 0);
      for (const { p } of options.map(p => ({ p, n: rank(p) })).sort((a, b) => b.n - a.n)) {
        const same = inSets.get(p)!.join(); if (tried.has(same)) continue; tried.add(same);
        if (++steps > MOST_STEPS) return false;
        moved.set(p, by); move(p, by);
        if (settle(deep + 1)) return true;
        move(p, -by); moved.delete(p);
      }
      return false;
    };
    const others = (first.levels || people.map(p => p.value)).filter(v => Math.abs(v - first.value) > 1e-7).sort((a, b) => Math.abs(a - first.value) - Math.abs(b - first.value));
    const found = others.slice(0, 40).some(to => { steps = 0; off.fill(0); moved.clear(); moved.set(first, to - first.value); move(first, to - first.value); return settle(1); });
    if (!found) return false;
    for (const p of moved.keys()) done.add(p); // the same other way shows that these could differ too
  }
  return true;
}
// Cells given away that way count as known: a few of them together aren't safe, and neither is anyone who shows once they are taken away.
// People who are in exactly the same totals form one cell, because nobody can tell them apart. "who" joins two results about one person.
function safeTogether<P extends Counted>(sets: P[][], people: P[], floor: number, who: (p: P) => unknown = p => p): boolean {
  const cells = new Map<string, { row: number[]; who: Set<unknown>; values: number[]; ends: Set<number>; people: P[] }>(), inside = sets.map(s => new Set(s)), end = endOf(people);
  for (const p of people) {
    const row = inside.map(s => (s.has(p) ? 1 : 0)), key = row.join("");
    if (!row.some(Boolean)) continue;
    const cell = cells.get(key) || { row, who: new Set(), values: [], ends: new Set(), people: [] };
    cells.set(key, cell); cell.who.add(who(p)); cell.values.push(p.value); cell.ends.add(end(p)); cell.people.push(p);
  }
  const found = [...cells.values()], known = givenAway(sets.map((_, s) => found.map(c => c.row[s]!)), found.map(c => (c.ends.size === 1 ? [...c.ends][0]! : 0)));
  const all = found.map((c, i) => ({ row: c.row, who: c.who, known: known[i]!, same: c.values.every(v => Math.abs(v - c.values[0]!) < HAIR), value: c.values[0]! }));
  let tries = 0;
  const safe = (list: typeof all): boolean => {
    if (!list.length) return true;
    const { rows, settled } = solve(sets.map((_, s) => list.map(c => c.row[s]!))), free = list.map((_, i) => i).filter(i => !settled.includes(i));
    // What the totals leave open, for each cell. A few cells can be singled out exactly when their open parts cancel out.
    const open = list.map((_, i) => { const r = settled.indexOf(i); return r < 0 ? free.map(f => (f === i ? 1 : 0)) : free.map(f => (PRIME - rows[r]![f]!) % PRIME); });
    const look = (from: number, chosen: typeof all, has: Set<unknown>, basis: { at: number; line: number[] }[]): boolean => {
      for (let i = from; i < list.length; i++) {
        const next = [...chosen, list[i]!], together = new Set([...has, ...list[i]!.who]);
        if (together.size >= 2 * floor) continue;
        if (together.size >= floor && !next.every(c => c.known) && !next.every(c => c.same && Math.abs(c.value - next[0]!.value) < HAIR)) continue;
        let line = open[i]!;
        for (const b of basis) { const f = line[b.at]!; if (f) line = line.map((v, k) => (v - ((f * b.line[k]!) % PRIME) + PRIME) % PRIME); }
        const at = line.findIndex(Boolean);
        if (++tries > MOST_TRIES || at < 0) return false;
        const inverse = power(line[at]!, PRIME - 2);
        if (!look(i + 1, next, together, [...basis, { at, line: line.map(v => (v * inverse) % PRIME) }])) return false;
      }
      return true;
    };
    return look(0, [], new Set(), []);
  };
  if (!safe(all) || (all.some(c => c.known) && !safe(all.filter(c => !c.known)))) return false;
  const given = new Set(found.flatMap((c, i) => (known[i] ? c.people : [])));
  return everyoneCouldDiffer(inside.map(s => new Set([...s].filter(p => !given.has(p)))), found.flatMap((c, i) => (known[i] ? [] : c.people)));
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
  const all = new Map<string, Kept>(), same = (list: Kept[]) => list.map(p => all.get(p.key)!);
  for (const p of [...earlier.flat(), ...next]) all.set(p.key, { ...all.get(p.key), ...p });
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

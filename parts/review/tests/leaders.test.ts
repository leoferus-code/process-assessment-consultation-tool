import assert from "node:assert/strict";
import { test } from "node:test";
import { dice } from "../../../engine/tests/dice.ts";
import { enough, GROUP, isDue, leadersView, levelOf, nextMonth } from "../leaders.ts";
import type { Kept, LeadersView, PersonWork } from "../leaders.ts";

const person = (who: string, done: boolean, better = false): PersonWork => ({ who, tasks: 2, finished: done ? 2 : 1, improved: better ? 1 : 0 }), crowd = (n: number, done: number, from = 0) => Array.from({ length: n }, (_, k) => person(`p${from + k}`, k < done));

test("finished work and getting better are two words, and too few people show nothing", () => {
  assert.equal(GROUP(2), 6); assert.equal(leadersView(nextMonth([], crowd(5, 3), 2)!, 2), null);
  assert.deepEqual(leadersView(nextMonth([], [...crowd(6, 6).slice(0, 5), person("x", true, true)], 2)!, 2), { done: "most", better: "few" });
  assert.deepEqual([0, 2, 3, 4, 6].map(k => levelOf(k, 6, 2)), ["few", "few", "half", "most", "most"]); assert.deepEqual([4, 5, 7, 8].map(k => levelOf(k, 12, 2)), ["few", "half", "half", "most"]); assert.equal(GROUP(5), 12);
  assert.throws(() => nextMonth([], [person("a", true), person("a", false)], 2), /once/);
});
test("nobody comes in alone, and nobody who leaves can be subtracted", () => {
  const one = nextMonth([], crowd(6, 3), 2)!; assert.deepEqual(nextMonth(one, [...crowd(6, 3), person("new", true)], 2), one, "one new person waits");
  const seven = nextMonth([], crowd(7, 3), 2)!; assert.deepEqual(nextMonth(seven, crowd(6, 3), 2), seven, "somebody without tasks keeps their place"); assert.equal(nextMonth(one, [...crowd(6, 3), ...crowd(6, 0, 6)], 2)!.length, 12);
});
test("when too few of one group are left, the words stop for good", () => {
  assert.deepEqual([[6, 6], [5, 6], [6, 8], [5, 8], [7, 13], [6, 13]].map(([still, of]) => enough(still!, of!, 2)), [true, false, true, false, true, false]); assert.deepEqual([enough(8, 8, 3), enough(7, 8, 3)], [true, false]);
  const one = nextMonth([], crowd(6, 3), 2)!; assert.equal(nextMonth(one, crowd(5, 3), 2), null); assert.equal(nextMonth(one, [...crowd(5, 3), ...crowd(20, 0, 10)], 2), null, "newer people don't hide the few who are left of an older group");
  for (const done of [0, 3, 5]) assert.equal(nextMonth(one, crowd(5, done), 2), null, "it never depends on how anybody did");
});
test("the numbers move on with the calendar, and with nothing else", () => { assert.deepEqual([isDue(null, "2026-03-05"), isDue("2026-03-05", "2026-03-31"), isDue("2026-03-31", "2026-04-01"), isDue("2026-12-31", "2027-01-01")], [true, false, true, true]); });

// ---------- Everything a reader could work out ----------
// The reader knows the rule, who is in the project, who came in when, and saw every page. For each way in which people could have finished, this makes all the pages.
// Ways with the same pages can't be told apart. If somebody finished by a certain look in every one of them, or in none, the reader knows that about them.
// "allowed" is how many people, who came in together, may be known to agree: twice the smallest group.
type Rule = (states: PersonWork[][]) => string[]; // one page for each look
function known(rule: Rule, arrive: number[], looks: number, { insider = false, alike = true }: { insider?: boolean; alike?: boolean } = {}): { sure: number; bad: number; ways: number } {
  const n = arrive.length, options = arrive.map(a => looks - a + 1), ways = options.reduce((x, y) => x * y, 1), told = new Map<string, Uint8Array>(), pages = new Map<string, string>(), at = new Uint8Array(n), groups = [...new Set(arrive)], inside = insider ? n - 1 : -1;
  for (let way = 0; way < ways; way++) {
    for (let k = 0, x = way; k < n; k++) { at[k] = arrive[k]! + (x % options[k]!); x = Math.floor(x / options[k]!); } // the look by which each one had finished. "looks" means never
    // A rule that can't tell the people of one group apart makes the same pages for the same counts. "alike" uses that, so 3 million ways take a second.
    let key = ""; if (alike) for (const g of groups) { const c = new Array<number>(looks + 1).fill(0); for (let k = 0; k < n; k++) if (arrive[k] === g) c[at[k]!]!++; key += `${c.join()};`; } else key = at.join();
    let seen = pages.get(key); if (seen === undefined) pages.set(key, (seen = rule(Array.from({ length: looks }, (_, t) => arrive.flatMap((a, k) => (a <= t ? [person(`p${k}`, at[k]! <= t)] : [])))).join("|")));
    if (insider) seen += `#${at[inside]}`;
    let facts = told.get(seen); if (!facts) told.set(seen, (facts = new Uint8Array(n * looks))); // for each person and look: 1 when they had finished in some way, 2 when they hadn't
    for (let k = 0; k < n; k++) for (let t = arrive[k]!; t < looks; t++) facts[k * looks + t]! |= at[k]! <= t ? 1 : 2;
  }
  let sure = 0, bad = 0;
  for (const facts of told.values()) for (let t = 0; t < looks; t++) for (const g of groups) for (const fact of [1, 2]) {
    let people = 0; for (let k = 0; k < n; k++) if (arrive[k] === g && g <= t && k !== inside && facts[k * looks + t] === fact) people++;
    if (people) { sure++; if (people < 4) bad++; } // fewer than twice the smallest group of 2
  }
  return { sure, bad, ways };
}
const say = (v: LeadersView | null) => (v ? v.done : "hidden");
const ours: Rule = states => { let kept: Kept[] = []; return states.map(s => { kept = nextMonth(kept, s, 2)!; return say(leadersView(kept, 2)); }); };
const group = (size: number, at: number) => Array.from({ length: size }, () => at);


test("two and three looks: whoever knows the rule, and every page, still can't tell about one person", () => {
  let whole = 0;
  for (const [arrive, looks] of [[group(6, 0), 3], [group(8, 0), 3], [[...group(6, 0), ...group(6, 1)], 2], [[...group(6, 0), ...group(3, 1)], 3], [[...group(6, 0), ...group(6, 1)], 3]] as const) { const r = known(ours, [...arrive], looks); assert(r.ways > 4000); assert.equal(r.bad, 0, `${arrive.join("")} over ${looks} looks`); whole += r.sure; }
  assert(whole > 0, "it does see that a whole group may be known to agree, which is allowed (D35)");
});
test("a reader who has tasks too, and knows about themself, learns nothing about one other person", () => { for (const [arrive, looks] of [[group(6, 0), 3], [group(8, 0), 2], [[...group(6, 0), ...group(6, 1)], 2]] as const) assert.equal(known(ours, [...arrive], looks, { insider: true }).bad, 0, arrive.join("")); });
test("this test finds the leaks it is meant to find", () => {
  const count = (s: PersonWork[]) => s.filter(p => p.finished === p.tasks).length, exact: Rule = states => states.map(s => `${count(s)}`);
  // The way it was before: exact numbers that stay until, in each team, nobody or at least two people changed. That they stay tells something. The last two people are a team.
  const waits: Rule = states => { let shown = states[0]!; return states.map(s => { const was = new Map(shown.map(p => [p.who, p.finished])), moved = s.map(p => was.get(p.who) !== p.finished), teams = [moved.slice(0, -2), moved.slice(-2)].map(t => t.filter(Boolean).length); if (teams.every(m => m !== 1)) shown = s; return `${count(shown)}`; }); };
  const narrow: Rule = states => states.map(s => (count(s) === 0 ? "nobody" : count(s) === s.length ? "everybody" : "some")); // words that leave no room, and one person who comes in alone
  assert(known(exact, [...group(6, 0), 1], 2).bad > 0, "exact numbers, and one new person"); assert(known(waits, group(5, 0), 3, { alike: false }).bad > 0, "that a number stays tells about one person"); assert(known(narrow, [...group(6, 0), 1], 2).bad > 0, "one person who comes in alone"); assert(known(exact, group(4, 0), 1, { insider: true }).bad > 0, "somebody who knows about themself");
});

// ---------- When people leave, and both words together ----------
// The same reader, who also knows who left and when, and maybe about themself. People who came, stayed and left at the same looks are one "set", because no page tells them apart.
// "both": each person may have finished, may have got better, or both. "back": somebody who had finished may get a new task. What the reader may not learn: that all or none of fewer than twice the smallest group did.
interface Set1 { group: number; here: number[]; size: number } // group: the look they came in with. here: the looks at which they have tasks
type Pages = (states: PersonWork[][], min: number) => string[];
function leaving(rule: Pages, sets: Set1[], looks: number, { min = 2, reader = -1, back = false, both = false, most = 40000 } = {}): { bad: number; ways: number } | null {
  const mixes = (n: number) => { const out: number[][] = []; for (let a = 0; a <= n; a++) for (let b = 0; both ? a + b <= n : b < 1; b++) for (let c = 0; both ? a + b + c <= n : c < 1; c++) out.push([n - a - b - c, a, b, c]); return out; }; // how many did: nothing, finished, got better, both
  const after = (p: number[], q: number[]) => q[0]! <= p[0]! && q[3]! >= p[3]! && q[1]! + q[3]! >= p[1]! + p[3]! && q[2]! + q[3]! >= p[2]! + p[3]!;
  const options = sets.map(s => { let all: number[][][] = [[]]; for (const _ of s.here) { all = all.flatMap(w => mixes(s.size).filter(m => back || !w.length || after(w.at(-1)!, m)).map(m => [...w, m])); if (all.length > most) return all; } return all; }), ways = options.reduce((x, o) => x * o.length, 1); if (ways > most) return null;
  const facts = (m: number[]) => [...m, m[1]! + m[3]!, m[2]! + m[3]!], told = new Map<string, [number, number][][][]>(), pages = new Map<string, string>();
  for (let way = 0; way < ways; way++) {
    let x = way; const pick = options.map(o => { const w = o[x % o.length]!; x = Math.floor(x / o.length); return w; });
    const at = Array.from({ length: looks }, (_, t) => sets.map((s, j) => pick[j]![s.here.indexOf(t)] ?? null)), sum = JSON.stringify(at); let seen = pages.get(sum);
    if (seen === undefined) pages.set(sum, (seen = rule(at.map(ms => ms.flatMap((m, j) => (m ? m.flatMap((n, kind) => Array.from({ length: n }, () => kind)).map((kind, k) => person(`${j}-${k}`, kind % 2 === 1, kind > 1)) : []))), min).join("|")));
    if (reader >= 0) seen += JSON.stringify(pick[reader]);
    const was = told.get(seen), now = pick.map(w => w.map(m => facts(m))); if (!was) told.set(seen, now.map(w => w.map(m => m.map(n => [n, n])))); else now.forEach((w, j) => w.forEach((m, q) => m.forEach((n, z) => { const r = was[j]![q]![z]!; r[0] = Math.min(r[0], n); r[1] = Math.max(r[1], n); })));
  }
  let bad = 0;
  for (const known of told.values()) for (let t = 0; t < looks; t++) for (const g of new Set(sets.map(s => s.group))) for (let z = 0; z < (both ? 6 : 2); z++) for (const all of [true, false]) {
    let people = 0; sets.forEach((s, j) => { const r = known[j]![s.here.indexOf(t)]?.[z]; if (r && j !== reader && s.group === g && (all ? r[0] === s.size : r[1] === 0)) people += s.size; });
    if (people && people < 2 * min) bad++;
  }
  return { bad, ways };
}
const words = (kept: Kept[], min: number) => { const v = leadersView(kept, min); return v ? `${v.done} ${v.better}` : "hidden"; };
// A rule with a limit: "null" from it means that the words stop for good.
const stopping = (next: (kept: Kept[], s: PersonWork[], min: number) => Kept[] | null): Pages => (states, min) => { let kept: Kept[] = [], still = false; return states.map(s => { const n = still ? null : next(kept, s, min); if (n) kept = n; else still = true; return `${words(kept, min)}${still ? ", for good" : ""}`; }); };
const now = stopping(nextMonth), ghosts = (kept: Kept[], s: PersonWork[]) => [...s, ...kept.filter(k => !s.some(p => p.who === k.who)).map(k => person(k.who, k.done, k.better))];
const before = stopping((kept, s, min) => nextMonth(kept, ghosts(kept, s), min)); // the way it was: whoever left counts as if they could still change
const lower = stopping((kept, s, min) => (kept.length && kept.filter(k => s.some(p => p.who === k.who)).length < GROUP(min) - 2 ? null : nextMonth(kept, ghosts(kept, s), min))); // a limit of two fewer
const set = (size: number, here: number[], group = 0): Set1 => ({ group, here, size });

const LEFT: [string, Set1[], number, { min?: number; reader?: number }][] = [
  ["5 of 6 left", [set(5, [0]), set(1, [0, 1])], 2, {}], ["8 of 9 left", [set(8, [0]), set(1, [0, 1])], 2, {}], ["4 of 6 left, and the reader stayed", [set(4, [0]), set(1, [0, 1]), set(1, [0, 1])], 2, { reader: 2 }], ["8 of 10 left, and the reader stayed", [set(8, [0]), set(1, [0, 1]), set(1, [0, 1])], 2, { reader: 2 }], ["6 of 8 left, with a smallest group of 3", [set(6, [0]), set(2, [0, 1])], 2, { min: 3 }],
];
test("when nearly everybody has left, the words don't give away the few who stayed", () => { for (const [name, sets, looks, more] of LEFT) for (const both of [false, true]) { assert(leaving(before, sets, looks, { ...more, both, most: 400000 })!.bad > 0, `the way it was gives somebody away: ${name}`); assert.equal(leaving(now, sets, looks, { ...more, both, most: 400000 })!.bad, 0, name); } });
test("a limit of two fewer would give somebody away", () => { const sets = [set(3, [0, 1]), set(3, [0, 1, 2]), set(1, [0, 1, 2])], more = { reader: 2 }; assert(leaving(lower, sets, 3, more)!.bad > 0); assert.equal(leaving(now, sets, 3, more)!.bad, 0); });
test("people who come, leave and come back at random, with both words, and a reader who has tasks", () => {
  const roll = dice(20261225), int = (a: number, b: number) => a + Math.floor(roll() * (b - a + 1)); let tried = 0, found = 0;
  for (const both of [false, true]) for (let turn = 0, cases = 0; cases < 60 && turn < 5000; turn++) {
    const min = int(0, 3) ? 2 : 3, looks = int(2, 3), sets: Set1[] = [];
    for (let g = 0; g < (int(0, 3) ? 1 : 2); g++) { let left = int(GROUP(min), GROUP(min) + 3); for (let k = int(1, 3); k > 0 && left; k--) { const size = k === 1 ? left : int(1, left); left -= size; sets.push(set(size, [g, ...Array.from({ length: looks - g - 1 }, (_, t) => g + t + 1).filter(() => int(0, 2))], g)); } }
    let reader = -1; if (int(0, 1)) { const s = sets[int(0, sets.length - 1)]!; if (s.size > 1) { s.size--; reader = sets.push({ ...s, size: 1 }) - 1; } }
    const more = { min, reader, both, back: int(0, 1) === 1, most: 15000 }, r = leaving(now, sets, looks, more); if (!r) continue;
    cases++; tried++; assert.equal(r.bad, 0, JSON.stringify([sets, looks, more])); if (leaving(before, sets, looks, more)!.bad) found++;
  }
  assert(tried === 120, `${tried} cases`); assert(found > 10, "the same cases find the way it was");
});

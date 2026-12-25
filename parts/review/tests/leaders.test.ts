import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUP, isDue, leadersView, levelOf, nextMonth } from "../leaders.ts";
import type { Kept, LeadersView, PersonWork } from "../leaders.ts";

const person = (who: string, done: boolean, better = false): PersonWork => ({ who, tasks: 2, finished: done ? 2 : 1, improved: better ? 1 : 0 }), crowd = (n: number, done: number, from = 0) => Array.from({ length: n }, (_, k) => person(`p${from + k}`, k < done));

test("finished work and getting better are two words, and too few people show nothing", () => {
  assert.equal(GROUP(2), 6); assert.equal(leadersView(nextMonth([], crowd(5, 3), 2), 2), null);
  assert.deepEqual(leadersView(nextMonth([], [...crowd(6, 6).slice(0, 5), person("x", true, true)], 2), 2), { done: "most", better: "few" });
  assert.deepEqual([0, 2, 3, 4, 6].map(k => levelOf(k, 6, 2)), ["few", "few", "half", "most", "most"]); assert.deepEqual([4, 5, 7, 8].map(k => levelOf(k, 12, 2)), ["few", "half", "half", "most"]); assert.equal(GROUP(5), 12);
  assert.throws(() => nextMonth([], [person("a", true), person("a", false)], 2), /once/);
});
test("nobody comes in alone, and nobody who leaves can be subtracted", () => {
  const one = nextMonth([], crowd(6, 3), 2); assert.deepEqual(nextMonth(one, [...crowd(6, 3), person("new", true)], 2), one, "one new person waits");
  assert.equal(nextMonth(one, crowd(5, 3), 2).length, 6, "somebody without tasks keeps their place"); assert.equal(nextMonth(one, [...crowd(6, 3), ...crowd(6, 0, 6)], 2).length, 12);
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
const ours: Rule = states => { let kept: Kept[] = []; return states.map(s => { kept = nextMonth(kept, s, 2); return say(leadersView(kept, 2)); }); };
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

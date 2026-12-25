import assert from "node:assert/strict";
import { test } from "node:test";
import { dice } from "../../../engine/tests/dice.ts";
import { leadersView, nextLook } from "../leaders.ts";
import type { LeadersView, Look, PersonWork } from "../leaders.ts";

const person = (who: string, tasks: number, finished: number, improved: number, team = "north"): PersonWork => ({ who, groups: { team }, tasks, finished, improved });
const crowd = [person("a", 2, 2, 1), person("b", 2, 0, 0), person("c", 1, 1, 0), person("d", 2, 1, 1), person("e", 2, 2, 0, "south"), person("f", 2, 0, 0, "south"), person("g", 2, 1, 1, "south"), person("h", 1, 0, 0, "south")];

test("finished work and proven improvement are two numbers, and each person counts once", () => {
  const v = leadersView(crowd, 2);
  assert.deepEqual(v.everyone, { finished: 38, improved: 38, people: 8 });
  assert.equal(JSON.stringify(v).includes('"a"'), false);
});
test("a person who may only see totals reaches no single person", () => {
  assert.equal(leadersView([person("a", 1, 1, 1)], 2).everyone, null);
  // Two people who both finished everything: the average would say so of each of them.
  assert.equal(leadersView([person("a", 1, 1, 0), person("b", 1, 1, 1)], 2).everyone, null);
  // Everything that was finished also helped. That would be known of each of them too.
  assert.equal(leadersView([person("a", 1, 1, 1), person("b", 1, 0, 0)], 2).everyone, null);
  // One person alone in a group: neither the group nor what is left when it is subtracted.
  const alone = leadersView([...crowd.slice(0, 4), person("z", 2, 1, 0, "south")], 2);
  assert.deepEqual(alone.splits[0]!.groups, [{ name: "north", hidden: true }, { name: "south", hidden: true }]);
  assert.throws(() => leadersView([person("a", 1, 1, 0), person("a", 1, 0, 0)], 2), /once/);
});

// Every world somebody could think of that gives the same page. If a person is the same in all of them, the page gave that person away.
const yes = (w: PersonWork) => [w.finished === w.tasks, w.improved > 0] as const;
const exact = (made: (readonly [boolean, boolean])[], work: PersonWork[], who: Set<string>) => [0, 1].map(k => made.filter((m, n) => who.has(work[n]!.who) && m[k as 0 | 1]).length).join();
// "strict": the reader thinks nobody gets better without finishing. That tells them more, so it is the harder test.
function givenAway(work: PersonWork[], v: LeadersView, floor: number, strict: boolean): string[] {
  if (!v.everyone) return [];
  const sets = [new Set(work.map(w => w.who)), ...v.splits.flatMap(s => s.groups.filter(g => "people" in g).map(g => new Set(work.filter(w => w.groups[s.by] === g.name).map(w => w.who))))], want = sets.map(s => exact(work.map(yes), work, s)), seen = work.map(() => [new Set<boolean>(), new Set<boolean>()] as const);
  const go = (made: (readonly [boolean, boolean])[]): void => {
    if (made.length === work.length) { if (sets.every((s, k) => exact(made, work, s) === want[k])) made.forEach((m, k) => { seen[k]![0].add(m[0]); seen[k]![1].add(m[1]); }); return; }
    for (const m of [[false, false], [true, false], [true, true], ...(strict ? [] : [[false, true]])] as [boolean, boolean][]) go([...made, m]);
  };
  go([]);
  // A group of at least twice the smallest size may show that it agrees (decision D35).
  const mayAgree = (w: PersonWork, k: 0 | 1) => sets.some(s => s.size >= 2 * floor && s.has(w.who) && new Set(work.filter(x => s.has(x.who)).map(x => yes(x)[k])).size === 1);
  return work.flatMap((w, n) => ([0, 1] as const).flatMap(k => (seen[n]![k].size === 1 && !mayAgree(w, k) ? [w.who] : [])));
}
const any = (roll: () => number): PersonWork[] => Array.from({ length: 2 + Math.floor(roll() * 4) }, (_, n) => { const tasks = 1 + Math.floor(roll() * 2), finished = Math.floor(roll() * (tasks + 1)); return person(`p${n}`, tasks, finished, Math.floor(roll() * (finished + 1)), roll() < 0.5 ? "north" : "south"); });
const naive = (work: PersonWork[]): LeadersView => ({ everyone: { finished: 0, improved: 0, people: work.length }, splits: [{ by: "team", groups: ["north", "south"].filter(name => work.filter(w => w.groups.team === name).length >= 2).map(name => ({ name, finished: 0, improved: 0, people: 2 })) }] });

test("in many made-up teams, no page gives a person away", () => {
  const roll = dice(4101); let shown = 0, caught = 0;
  for (let n = 0; n < 500; n++) {
    const strict = n % 2 === 0, work = any(roll).map(w => (strict && w.finished < w.tasks ? { ...w, improved: 0 } : w)), v = leadersView(work, 2);
    if (v.everyone) shown++;
    if (givenAway(work, naive(work), 2, strict).length) caught++; // the test must find the mistake when only the number of people is looked at
    assert.deepEqual(givenAway(work, v, 2, strict), [], JSON.stringify(work));
  }
  assert(shown > 50, `shown ${shown}`); assert(caught > 100, `caught ${caught}`);
});

test("looking every day never shows whose task was finished", () => {
  const first = nextLook([], crowd, 2); assert(first);
  const looks: Look[] = [first], one = crowd.map(w => (w.who === "b" ? { ...w, finished: 2 } : w));
  assert.equal(nextLook(looks, one, 2), null, "one person changed");
  const mixed = one.map(w => (w.who === "f" ? { ...w, finished: 2 } : w));
  assert.equal(nextLook(looks, mixed, 2), null, "two changed, but each alone in a group");
  assert.equal(nextLook(looks, crowd, 2), null, "nothing changed");
});
test("the numbers do move on when enough people changed", () => {
  const roll = dice(77); let moved = 0;
  for (let n = 0; n < 60; n++) { const make = () => Array.from({ length: 10 }, (_, k) => person(`p${k}`, 1, Math.floor(roll() * 2), Math.floor(roll() * 2), "north")), a = nextLook([], make(), 2); if (a && nextLook([a], make(), 2)) moved++; }
  assert(moved > 5, `moved ${moved}`);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { dice } from "../../../engine/tests/dice.ts";
import { queue, settings } from "../queue.ts";
import type { Waiting } from "../queue.ts";
import { comingBack } from "../repeats.ts";
import type { Heard } from "../repeats.ts";

const w = (about: string, reason: Waiting["reason"], since?: string): Waiting => ({ about, title: about, reason, opens: "x", ...(since ? { since } : {}) });
test("the most urgent comes first, then who has waited longest, and every reason stays", () => {
  const list = queue([w("task 1", "due-soon", "2026-03-01"), w("task 2", "late", "2026-03-05"), w("task 3", "late", "2026-03-02"), w("round 1", "urgent", "2026-03-09"), w("task 1", "no-source"), w("task 4", "late")]);
  assert.deepEqual(list.map(l => l.about), ["round 1", "task 3", "task 2", "task 4", "task 1"]);
  assert.deepEqual(list.at(-1)!.reasons, ["no-source", "due-soon"]);
});
test("a project can put another reason first, and a mistake in the order is said", () => {
  assert.equal(queue([w("a", "urgent"), w("b", "release")], ["release"])[0]!.about, "b");
  assert.deepEqual(settings({ order: ["late", "urgent"] }), []);
  assert.equal(settings({ order: ["late", "late"] }).length, 1);
  assert.equal(settings({ order: ["whatever"] }).length, 1);
});

const heard = (place: string, people: string[], asking: string[] = [], item = "q1"): Heard => ({ place, people, asked: asking.map(who => ({ item, type: "equipment", who })) }), said = (r: Heard[], min = 2) => comingBack(r, min).map(x => [x.item, x.atLeast, x.places]);
test("the same request from several places is pointed out, without an exact number", () => {
  const north = heard("north", ["a", "b", "c", "d"], ["a", "b"]), south = heard("south", ["e", "f", "g", "h"], ["e", "f", "g"]);
  assert.deepEqual(said([north, south]), [["q1", 2, ["north", "south"]]]);
  assert.deepEqual(said([north, heard("south", ["e", "f", "g", "h"])]), [], "one place is not a pattern");
});
test("one person can't be found through a request", () => {
  const north = heard("north", ["a", "b", "c", "d"], ["a", "b"]);
  assert.deepEqual(said([north, heard("south", ["e", "f", "g", "h"], ["e"])]), [], "somebody alone in a place isn't pointed at, and the other place isn't enough");
  assert.deepEqual(said([heard("north", ["a", "b", "c", "d"], ["a"]), heard("south", ["a", "f", "g", "h"], ["a"])]), [], "one person who asks twice is one person");
  assert.deepEqual(said([heard("north", ["a", "b"], ["a", "b"]), heard("south", ["c", "d", "e", "f"], ["c", "d"])]), [], "everyone in a small place asked, so nothing shows");
  assert.deepEqual(said([heard("north", ["a", "b", "c", "d"], ["a"]), heard("south", ["e", "f", "g", "h"], ["f"])], 1), [], "never below the floor");
});
test("whoever looks after every single round can't work out what one person asked", () => {
  // Rounds about one person each, released one by one. For each layout of places, every way in which people could have asked is tried.
  // Two ways that look the same all along can't be told apart. If a person is the same in all ways that look alike, the page gave them away.
  const roll = dice(8080), count = 10, simple = (r: Heard[]) => new Set(r.flatMap(x => x.asked.map(a => a.who))).size >= 2; let naive = 0, shown = 0;
  const away = (show: (r: Heard[]) => unknown, places: string[]) => {
    const alike = new Map<string, number[]>();
    for (let way = 0; way < 1 << count; way++) { const rounds = places.map((p, k) => heard(p, [`p${k}`], way & (1 << k) ? [`p${k}`] : [])), seen = JSON.stringify(rounds.map((_, k) => show(rounds.slice(0, k + 1)))); alike.set(seen, [...(alike.get(seen) ?? []), way]); }
    return [...alike.values()].filter(ways => places.some((_, k) => new Set(ways.map(w => w & (1 << k))).size === 1)).length;
  };
  for (let n = 0; n < 12; n++) { const places = Array.from({ length: count }, () => (roll() < 0.5 ? "north" : "south")); assert.equal(away(said, places), 0, places.join()); naive += away(simple, places); if (said(places.map((p, k) => heard(p, [`p${k}`], k % 4 ? [`p${k}`] : []))).length) shown++; }
  assert(naive > 12, `the simple way must be found out, ${naive}`); assert(shown > 2, `${shown}`);
});

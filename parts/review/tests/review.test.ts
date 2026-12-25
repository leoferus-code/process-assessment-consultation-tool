import assert from "node:assert/strict";
import { test } from "node:test";
import { queue, settings } from "../queue.ts";
import type { Waiting } from "../queue.ts";
import { comingBack } from "../repeats.ts";
import type { Asked } from "../repeats.ts";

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

const ask = (who: string, place: string, more: Partial<Asked> = {}): Asked => ({ item: "q1", type: "equipment", who, place, closed: true, ...more });
const many = { north: 6, south: 5 };
test("the same request from several places is pointed out, without an exact number", () => {
  const list = [ask("a", "north"), ask("b", "north"), ask("c", "south"), ask("d", "south"), ask("e", "south")];
  assert.deepEqual(comingBack(list, 2, many), [{ item: "q1", type: "equipment", atLeast: 2, places: ["north", "south"] }]);
  assert.deepEqual(comingBack(list.slice(0, 2), 2, many), [], "one place is not a pattern");
});
test("one person can't be found through a request", () => {
  // Somebody alone in a place is never named by it, nor is it said that a place is hidden.
  assert.deepEqual(comingBack([ask("a", "north"), ask("b", "north"), ask("c", "south")], 2, many), [{ item: "q1", type: "equipment", atLeast: 2, places: ["north"] }]);
  // One person who asks again and again is still one person.
  assert.deepEqual(comingBack([ask("a", "north"), ask("a", "south"), ask("a", "north")], 2, many), []);
  // An open round would show who sent their form just now.
  assert.deepEqual(comingBack([ask("a", "north"), ask("b", "south", { closed: false })], 2, many), []);
  // Everyone in a small place asked, so each of them did. And without knowing how many there are, no place is named.
  assert.deepEqual(comingBack([ask("a", "north"), ask("b", "north"), ask("c", "south")], 2, { north: 2, south: 5 })[0]!.places, []);
  assert.deepEqual(comingBack([ask("a", "north"), ask("b", "north"), ask("c", "south")], 2)[0]!.places, []);
  assert.deepEqual(comingBack([ask("a", "north"), ask("b", "south")], 1, many)[0]!.atLeast, 2, "never below the floor");
});

import assert from "node:assert/strict";
import { test } from "node:test";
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

const heard = (who: string, place: string, item = "q1"): Heard => ({ item, type: "equipment", title: item, who, places: [{ by: "town", name: place }] });
test("the same request, from two people in two places, is pointed out to those who may read it", () => {
  assert.deepEqual(comingBack([heard("a", "north"), heard("b", "south"), heard("b", "south"), heard("c", "south", "q2")]), [{ title: "q1", type: "equipment", people: 2, places: ["north", "south"] }]);
  assert.deepEqual([comingBack([heard("a", "north"), heard("b", "north")]), comingBack([heard("a", "north"), heard("a", "south")]), comingBack([])], [[], [], []], "one place, or one person, is not a pattern");
});

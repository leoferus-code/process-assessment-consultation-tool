import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { comment, end, endingsFor, factor, isOpen, settings, standing } from "../talk.ts";
import type { Talk } from "../talk.ts";

const start: Talk = { people: ["a", "b"], comments: [], factors: [], said: [] }, both = { acknowledgment: { allowContinuedDisagreement: true } };
const ok = <T>(t: T | { problem: string } | "changed"): T => { assert(t !== "changed" && !(t && typeof t === "object" && "problem" in t), JSON.stringify(t)); return t as T; };

test("everyone writes only their own comment, and nobody changes another one", () => {
  const one = ok(comment(start, "a", "Mine", 0)), two = ok(comment(one, "b", "Also mine", 0));
  assert.deepEqual(two.comments.map(c => [c.who, c.text]), [["a", "Mine"], ["b", "Also mine"]]);
  assert.equal(ok(comment(two, "b", "Changed", 1)).comments.find(c => c.who === "a")!.text, "Mine");
  assert.equal(comment(two, "b", "Old page", 0), "changed");
  assert("problem" in (comment(two, "c", "Not mine to say", 0) as object));
});
test("possible causes are shared, and only my own can be taken out by me", () => {
  const t = ok(factor(ok(factor(start, "a", "Different days", true)), "b", "different days", true));
  assert.equal(t.factors.length, 1);
  assert("problem" in factor(t, "b", "Different days", false));
  assert.equal(ok(factor(t, "a", "Different days", false)).factors.length, 0);
});
test("accepting the plan and still seeing it differently is a real choice", () => {
  const t = ok(end(ok(end(start, "a", "accept", "3", both)), "b", "accept-differ", "3", both));
  assert.equal(standing(t, "3"), "agreed-differ");
  assert.equal(standing(ok(end(t, "b", "accept", "3", both)), "3"), "agreed");
  assert.equal(standing(ok(end(start, "a", "accept", "3", both)), "3"), "waiting");
  assert.equal(standing(start, "1"), "not-talked");
  assert.equal(standing(t, "4"), "plan-changed", "the plan changed after they accepted it");
  assert.deepEqual(endingsFor({}), ["accept", "not-yet"]);
  assert("problem" in end(start, "b", "accept-differ", "1", {}));
});
test("nothing opens before the results are out, or in a stopped round", () => {
  assert.deepEqual([isOpen({ released: null }), isOpen({ released: "2026-01-01" }), isOpen({ released: "2026-01-01", stopped: "2026-01-02" })], [false, true, false]);
});
test("every project's coaching settings can be read", () => {
  const kits = new URL("../../../kits/", import.meta.url);
  for (const d of readdirSync(kits)) { let kit; try { kit = JSON.parse(readFileSync(new URL(`${d}/template.json`, kits), "utf8")); } catch { continue; } assert.deepEqual(settings(kit.modules?.find((m: { id: string }) => m.id === "coaching")?.settings), []); }
  assert.deepEqual([settings({ guidedQuestions: "one" }).length, settings({ something: 1 }).length], [1, 0]);
});

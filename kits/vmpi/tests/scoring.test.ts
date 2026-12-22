// The 14 scoring tests from expected-results.md, on the real engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeResult, encodeResult, findCodes, levelOf, levelRule, officialOf, questionsFor, scoreOne } from "../../../engine/src/index.ts";
import type { Answers, CodeFormat, Template } from "../../../engine/src/index.ts";
import { cover, json, numbered, read, section } from "../../../tools/kit-docs.ts";

const at = (f: string) => new URL("../" + f, import.meta.url);
const kit: Template = json(at("template.json")), format: CodeFormat = json(at("results-code.json")), items = kit.items!;
const fill = (v: string, more: Answers = {}): Answers => ({ ...Object.fromEntries(items.map(i => [i.id, v])), ...more });
const run = (a: Answers, stage = "run") => scoreOne(kit, a, stage);
const points = (x: ReturnType<typeof run>, id: string) => { const s = x.sections.find(q => q.id === id)!; return Math.round(s.score! * s.weight! / 10) / 10; };

const record = {
  id: "abc12345", attempt: 2, date: "2026-12-02T18:00:00.000Z", store: "Test Store Ñ <b>", code: "0000", city: "Town, TX", role: "sm", name: "Pat", contact: "Lee",
  platform: "Other", stage: "run", answers: fill("2", { B1: "x", D1: "1" }), time: { n: "45", unit: "minutes", how: "Measured" }, plan: { D1: { owner: "Parts Manager", due: "2026-12-20", status: "In progress" } },
};
const withNotes = { ...record, notes: { A1: "SECRETNOTE" } }, decode = (code: string) => decodeResult(kit, format, code);
const inside = (code: string) => Buffer.from(code.split(":")[1]!, "base64").toString();

cover(numbered(section(read(at("expected-results.md")), "## The 14 scoring tests")), {
  "1. ": () => { const x = run(fill("2")); assert.deepEqual([x.overall, x.level, x.questions], [100, "green", 33]); },
  "2. ": () => { const x = run(fill("1")); assert.deepEqual([x.overall, x.level, x.teams.filter(t => t.level === "red").length], [50, "yellow", 0]); },
  "3. ": () => { const x = run(fill("x")); assert.deepEqual([x.overall, x.level, x.fixes.length], [0, "red", 33]); assert(x.fixes.every(f => f.text.startsWith("Find out"))); },
  "4. ": () => { const x = run(fill("2", { A1: "0" })); assert.deepEqual([points(x, "A"), Math.round(x.overall!), x.level, x.reasons.map(r => r.because)], [12, 97, "yellow", [["A1"]]]); },
  "5. ": () => { const x = run(fill("2"), "none"), left = new Set(questionsFor(kit, { stage: "none" }).map(i => i.id)); assert.deepEqual([x.questions, x.overall, x.level, items.map(i => i.id).filter(id => !left.has(id))], [30, 100, "green", ["C6", "F2", "F3"]]); },
  "6. ": () => { const x = run(fill("2", { B1: "0" })); assert.deepEqual([points(x, "B"), Math.round(x.overall!), x.level], [17.1, 97, "green"]); },
  "7. ": () => { const x = run(fill("2", { D2: "0", D3: "0", D4: "0" })); assert(x.overall! >= 80); assert.deepEqual([x.level, x.reasons.map(r => r.because)], ["yellow", [["Parts"]]]); },
  "8. ": () => assert.deepEqual([79.96, 80, 49.99, 50].map(n => levelOf(levelRule(kit), n)), ["yellow", "green", "red", "yellow"]),
  "9. ": () => { const x = run(fill("2", { D3: undefined })); assert.deepEqual([x.complete, x.overall, x.missing], [false, null, ["D3"]]); },
  "10. ": () => assert.deepEqual(run(fill("2", { F1: "1", C2: "0", B2: "0", A2: "0", A3: "1", D2: "0" })).fixes.slice(0, 5).map(f => f.id), ["F1", "C2", "A2", "D2", "B2"]),
  "11. ": () => assert.deepEqual([items.filter(i => i.mustHave).map(i => i.id), kit.sections!.reduce((n, s) => n + s.weight, 0)], [["A1", "C1", "D1", "E1", "E2", "F1"], 100]),
  "12. ": () => { const code = encodeResult(kit, format, withNotes); assert.deepEqual(decode(code).record, record); assert(!inside(code).includes("SECRET")); },
  "13. ": () => {
    const code = encodeResult(kit, format, record), wrapped = "Hi\n> " + code.replace(/(.{60})/g, "$1\r\n> ") + "\nThanks";
    assert.deepEqual(findCodes(format, wrapped), [code]);
    assert.throws(() => decode(code.replace("VMPI1:eyJ", "VMPI1:eyK")), /damaged/);
  },
  "14. ": () => {
    const code = encodeResult(kit, format, { ...withNotes, role: "te" }), r = decode(code).record;
    assert.deepEqual([r.name, r.contact, r.plan], ["", "", {}]);
    assert(!/Pat|Lee|Parts Manager/.test(inside(code)));
  },
});

test("A result from the live tool is read as template version 1.0.0", () => assert.deepEqual(decode(encodeResult(kit, format, record)).template, { id: "vmpi-readiness", version: "1.0.0" }));
test("A score survives the trip through a code", () => assert.deepEqual(run(decode(encodeResult(kit, format, record)).record.answers as Answers), run(record.answers)));
test("Fix order: must-haves in question order, then most points lost", () => assert.deepEqual(run(fill("2", { F1: "1", C2: "0", A2: "1", A1: "0" })).fixes.map(f => f.id), ["A1", "F1", "C2", "A2"]));
test("An answer that is not on the scale blocks the score", () => assert.deepEqual(run(fill("2", { B2: "7" })).missing, ["B2"]));
test("The newest form from the named role is official", () => assert.equal(officialOf(kit, [["sm", "2026-09-01"], ["sm", "2026-12-04"], ["gm", "2026-12-05"]].map(([role, date]) => ({ role: role!, date: date!, answers: {} })))?.date, "2026-12-04"));
test("A code that is not one, or names an unknown role, is refused", () => {
  assert.throws(() => decode("hello"), /not a results code/);
  assert.throws(() => encodeResult(kit, format, { ...record, role: "zz" }), /no role/);
});

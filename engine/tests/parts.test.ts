// Parts, sharing and older files, with made-up subjects.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTemplate, NEVER, partList, partOn, partsMissing, readTemplate, shareTemplate } from "../src/index.ts";
import { startAbouts } from "../src/load.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import type { Template } from "../src/index.ts";
import { makeProject } from "./anything.ts";

const { parts: PARTS, broken } = await startAbouts(ABOUTS, 5000, () => {});
test("Every part says what it needs, shows and allows, and how to undo it", () => { for (const p of partList(makeProject(4), PARTS)) for (const k of ["name", "needs", "shows", "undo"] as const) assert(p[k].length > 3, `${p.id} ${k}`); assert(NEVER.length > 2); assert.deepEqual(broken, []); });
test("300 made-up projects: a part is on only with what it needs, and off always means off", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const kit = makeProject(seed), on = Object.keys(PARTS).filter(id => partOn(kit, id, PARTS));
    for (const id of on) { assert(PARTS[id]!.has(kit)); const off = { ...kit, modules: [{ id, enabled: false }] } as Template; assert.deepEqual(checkTemplate(off, PARTS), []); assert(!partOn(off, id, PARTS)); for (const p of partList(kit, PARTS).find(x => x.id === id)!.alsoOff) assert(!partOn(off, p, PARTS), `${p} needs ${id}`); }
    for (const id of Object.keys(PARTS).filter(x => !on.includes(x))) assert(!partOn({ ...kit, modules: [{ id, enabled: true }] } as Template, id, PARTS), id);
    assert.deepEqual([shareTemplate(kit).refused, readTemplate(shareTemplate(kit).file!).template], [[], kit], `project ${seed}`);
  }
});
test("A part or a card this copy doesn't have leaves the project sound, and is named, so it can't quietly do nothing", () => {
  const kit = { ...makeProject(4), modules: [{ id: "themse", enabled: true, settings: { x: 1 } }], layouts: [{ id: "d", label: "D", cards: [{ id: "c", type: "a-card-nobody-has" }] }] } as Template;
  assert.deepEqual([checkTemplate(kit, PARTS), partsMissing(kit, PARTS), partOn(kit, "themse", PARTS)], [[], ["themse"], false]);
  assert.match(checkTemplate({ ...kit, modules: [{ id: "coaching", enabled: true }], comparison: undefined }, PARTS).map(p => p.message).join(), /./);
});
test("A part that fails, or answers nonsense, about a project is off, and never open", () => {
  const kit = makeProject(4), part = (has: () => unknown, parts: string[] = []) => ({ x: { id: "x", name: "X", needs: "x", shows: "x", may: [], parts, order: 1, has: has as () => boolean, settings: () => { throw new Error("no"); } } });
  for (const p of [part(() => { throw new Error("no"); }), part(() => "yes"), part(() => 1), part(() => undefined), part(() => true, ["x"]), part(() => true, ["gone"])]) { assert.equal(partOn(kit, "x", p), false); assert.equal(partList(kit, p)[0]!.on, false); assert(Array.isArray(checkTemplate({ ...kit, modules: [{ id: "x", settings: 1 }] }, p))); }
  assert.equal(partOn(kit, "x", part(() => true)), true); for (const odd of ["constructor", "__proto__", "toString"]) assert.equal(partOn(kit, odd, part(() => true)), false);
});
test("An older file is read. What it didn't say stays closed, and is listed", () => {
  const old = { schema: "pact-template/0.2-draft", id: "old", version: "1.0.0", items: [{ id: "q", text: "Q?", type: "text" }], organization: { roles: [{ id: "a", label: "A" }] }, privacy: { access: [{ role: "a", sees: "Everything." }] }, reports: [{ id: "w", type: "work-queue", cards: ["Open tasks"] }], modules: [{ id: "coaching-workspace", enabled: false }, { id: "idea", enabled: true }] };
  const r = readTemplate(JSON.stringify(old)); assert(r.template); assert.deepEqual([r.template.privacy!.access![0]!.may, r.template.reports, r.changes.length], [["fill-form"], [], 2]); assert.match(r.changes[0]!, /can only fill in its own form for now.*"Everything\."/);
});

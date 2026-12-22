// Parts, sharing and older files, with made-up subjects.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTemplate, NEVER, partList, partOn, PARTS, readTemplate, shareTemplate } from "../src/index.ts";
import type { Template } from "../src/index.ts";
import { makeProject } from "./anything.ts";

test("Every part says what it needs, shows and allows, and how to undo it", () => { for (const p of partList(makeProject(4))) for (const k of ["name", "needs", "shows", "undo"] as const) assert(p[k].length > 3, `${p.id} ${k}`); assert(NEVER.length > 2); });
test("300 made-up projects: a part is on only with what it needs, and off always means off", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const kit = makeProject(seed), on = Object.keys(PARTS).filter(id => partOn(kit, id));
    for (const id of on) { assert(PARTS[id]!.has(kit)); const off = { ...kit, modules: [{ id, enabled: false }] } as Template; assert.deepEqual(checkTemplate(off), []); assert(!partOn(off, id)); for (const p of partList(kit).find(x => x.id === id)!.alsoOff) assert(!partOn(off, p), `${p} needs ${id}`); }
    for (const id of Object.keys(PARTS).filter(x => !on.includes(x))) assert(!partOn({ ...kit, modules: [{ id, enabled: true }] } as Template, id), id);
    assert.deepEqual([shareTemplate(kit).refused, readTemplate(shareTemplate(kit).file!).template], [[], kit], `project ${seed}`);
  }
});
test("A misspelled part can't quietly do nothing", () => assert.match(checkTemplate({ ...makeProject(4), modules: [{ id: "themse", enabled: false }] })[0]!.message, /PACT has no part called "themse"/));
test("An older file is read. What it didn't say stays closed, and is listed", () => {
  const old = { schema: "pact-template/0.2-draft", id: "old", version: "1.0.0", items: [{ id: "q", text: "Q?", type: "text" }], organization: { roles: [{ id: "a", label: "A" }] }, privacy: { access: [{ role: "a", sees: "Everything." }] }, reports: [{ id: "w", type: "work-queue", cards: ["Open tasks"] }], modules: [{ id: "coaching-workspace", enabled: false }, { id: "idea", enabled: true }] };
  const r = readTemplate(JSON.stringify(old)); assert(r.template); assert.deepEqual([r.template.privacy!.access![0]!.may, r.template.reports, r.changes.length], [["fill-form"], [], 2]); assert.match(r.changes[0]!, /can only fill in its own form for now.*"Everything\."/);
});

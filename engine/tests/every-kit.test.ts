// The same tests for every folder in kits/, whatever its subject. With no folders there, there is nothing to run, and that passes.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { checkSample, checkTemplate, groupMinimum, mayDo, orderOf, questionsFor } from "../src/index.ts";
import type { Sample, Template } from "../src/index.ts";

const kits = new URL("../../kits/", import.meta.url), json = (f: URL) => JSON.parse(readFileSync(f, "utf8"));
const folders = existsSync(kits) ? readdirSync(kits).filter(d => existsSync(new URL(`${d}/template.json`, kits))) : [];
// Groups whose names are the project's own: words, stage ids, answer values, and an add-on's own settings.
const OWN_NAMES = ["terms", "textAt", "fixAt", "anchors", "settings"];

for (const folder of folders) {
  const kit: Template = json(new URL(`${folder}/template.json`, kits));
  test(`${folder}: the template is sound, and loads`, () => {
    assert.deepEqual(checkTemplate(kit), []);
    assert.equal(orderOf(kit) !== null, Boolean(kit.comparison) || (kit.rules || []).some(r => r.kind === "tier"));
    assert(groupMinimum(kit) >= 2);
    questionsFor(kit);
    for (const r of kit.organization?.roles || []) assert.equal(typeof mayDo(kit, r.id, "totals"), "boolean");
  });
  test(`${folder}: any misspelled setting is caught`, () => {
    const copy = structuredClone(kit) as Record<string, any>, missed: string[] = [];
    let tried = 0;
    const walk = (v: Record<string, any>, path: string) => {
      for (const k of Object.keys(v)) {
        if (!Array.isArray(v)) { const value = v[k]; delete v[k]; v[k + "x"] = value; tried++; if (!checkTemplate(copy).some(p => p.message.includes(`"${k}x"`))) missed.push(`${path}${k}`); delete v[k + "x"]; v[k] = value; }
        if (v[k] && typeof v[k] === "object" && !OWN_NAMES.includes(k)) walk(v[k], `${path}${k} > `);
      }
    };
    walk(copy, "");
    assert(tried > 10);
    assert.deepEqual(missed, []);
  });
  for (const file of ["demo-data.json", ...(existsSync(new URL(`${folder}/regression/`, kits)) ? readdirSync(new URL(`${folder}/regression/`, kits)).filter(f => f.endsWith(".json")).map(f => `regression/${f}`) : [])])
    if (existsSync(new URL(`${folder}/${file}`, kits))) test(`${folder}: ${file} fits the template`, () => {
      const sample: Sample = json(new URL(`${folder}/${file}`, kits));
      assert.deepEqual(checkSample(kit, sample), []);
      assert.equal(sample.template.version, kit.version);
    });
}
test("Sample data that doesn't fit is refused", () => {
  const kit = { id: "x", version: "1.0.0", items: [{ id: "a", text: "A" }], scales: [{ id: "s", default: true, options: [{ value: "1", label: "One" }] }], organization: { perspectives: [{ id: "p", role: "r" }] } } as Template;
  const sample = { schema: "pact-sample/0.1", note: "Made up.", template: { id: "x", version: "1.0.0" }, collections: [{ id: "c", submissions: [{ perspective: "q", state: "lost", answers: { a: "9", b: "1" } }] }], followUps: [{ collection: "d", visit: 2, met: 1, of: 2 }] };
  assert.equal(checkSample(kit, sample).length, 5);
});

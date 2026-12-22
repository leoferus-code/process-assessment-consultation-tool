// Every folder in kits/ through the database, whatever its subject. The results must equal the ones worked out without it.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { compare, questionsFor, scoreOne, teamFacts } from "../../engine/src/index.ts";
import type { Answers, Response, Template } from "../../engine/src/index.ts";
import { dice, fillIn } from "../../engine/tests/anything.ts";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { start } from "./contract.ts";

const kits = new URL("../../kits/", import.meta.url);
for (const folder of existsSync(kits) ? readdirSync(kits).filter(d => existsSync(new URL(`${d}/template.json`, kits))) : []) test(`${folder}: the same results through the database`, async () => {
  const kit: Template = JSON.parse(readFileSync(new URL(`${folder}/template.json`, kits), "utf8")), db = sqliteDatabase(":memory:");
  try {
    const r = await start(db), p = await r.createProject(folder, kit), sides = kit.organization?.perspectives || [], roles = kit.organization?.roles || [];
    for (let seed = 1; seed <= 12; seed++) {
      const d = dice(seed), c = await r.openCollection({ project: p, label: `Round ${seed}` }), direct: Response[] = [];
      for (let n = 0; n < (sides.length || 6); n++) {
        const side = sides[n], stage = kit.stages?.length ? d.pick(kit.stages).id : undefined, role = side?.role ?? (roles.length ? d.pick(roles).id : undefined);
        const answers = fillIn(kit, seed * 9 + n, questionsFor(kit, { stage }), 0), notes = Object.fromEntries(Object.keys(answers).map(id => [id, "PRIVATE NOTE"]));
        const f = await r.startForm({ collection: c, ...(role ? { role } : {}), ...(side ? { perspective: side.id } : {}), ...(stage ? { stage } : {}) });
        await r.sendForm(f, await r.saveDraft(f, 1, answers, notes));
        direct.push({ role: role ?? "", date: "", ...(stage ? { stage } : {}), answers: answers as Answers });
      }
      const back = await r.asResponses([c]); assert.deepEqual(back.kit, kit);
      back.responses.forEach((x, n) => assert.deepEqual(scoreOne(kit, x.answers, x.stage), scoreOne(kit, direct[n]!.answers, direct[n]!.stage)));
      back.responses.forEach((x, n) => { direct[n]!.date = x.date; }); // the official answers are the newest ones, so both need the same dates
      const facts = teamFacts(kit, back.responses); assert(!/PRIVATE/.test(JSON.stringify([facts, back.responses])));
      assert.deepEqual(facts.items, teamFacts(kit, direct).items);
      if (kit.comparison) assert(compare(kit, (await r.asCollection(c)).collection).ranked.length, "A comparison of nothing proves nothing");
      if (kit.comparison) assert.deepEqual(compare(kit, (await r.asCollection(c)).collection).ranked, compare(kit, { id: c, submissions: sides.map((s, n) => ({ perspective: s.id, state: "submitted", answers: direct[n]!.answers })) }).ranked);
    }
  } finally { db.close(); }
});

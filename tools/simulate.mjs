// Tries a project with made-up answers, and says in plain words what comes out. It saves nothing.
//   npm run simulate kits/<name>
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { canSimulate, checkSample, compareSeveral, groupMinimum, levelRule, officialOf, readTemplate, reachLevels, scoreOne, simulate, SITUATIONS, teamFacts } from "../engine/src/index.ts";

const folder = process.argv[2], file = folder && join(resolve(folder), "template.json");
if (!file || !existsSync(file)) { console.error("\nUse it like this: npm run simulate kits/<name>\n"); process.exit(1); }
const read = readTemplate(readFileSync(file, "utf8"));
if (!read.template) { console.error(`\nThe template has problems:\n${read.problems.map(p => `  - ${p.message}`).join("\n")}\n`); process.exit(1); }
const kit = read.template, name = kit.identity?.name ?? kit.id, round = n => Math.round(n);
console.log(`\n${name}, version ${kit.version}. Every answer below is made up.\n`);
let bad = 0;
if (!canSimulate(kit).length) console.log("This project has no questions yet, so there is nothing to try.");
for (const s of canSimulate(kit)) {
  const sample = simulate(kit, s), problems = checkSample(kit, sample);
  console.log(`${SITUATIONS[s]}`);
  if (problems.length) { bad++; for (const p of problems) console.log(`  PROBLEM: ${p.message}`); }
  if (kit.comparison) for (const c of sample.collections || []) { const r = compareSeveral(kit, c), one = r.observers[0]?.result; console.log(`  ${c.label}: ${one?.status === "compared" ? `${one.coverage.paired} of ${one.coverage.eligible} questions have both answers. First to talk about: ${one.lead?.item.text ?? "nothing"}` : "waiting for the other side"}`); }
  if (sample.responses) {
    const f = teamFacts(kit, sample.responses), o = levelRule(kit) && officialOf(kit, sample.responses), x = o && scoreOne(kit, o.answers, o.stage);
    if (x?.overall !== undefined && x?.overall !== null) console.log(`  Official score: ${round(x.overall)} of 100, level ${x.level}`);
    console.log(levelRule(kit) ? `  Groups shown: ${f.columns.length}. People hidden because their group is too small: ${f.hidden}` : `  ${sample.responses.length} forms. ${sample.responses.length < groupMinimum(kit) ? "Too few to show anything." : "Enough to show."}`);
  }
}
for (const l of reachLevels(kit)) { if (!l.reached) bad++; console.log(l.reached ? `A form can end at the level "${l.level}".` : `PROBLEM: no form seems able to end at the level "${l.level}".`); }
console.log(bad ? `\n${bad} problems found.\n` : "\nNo problems found.\n");
process.exit(bad ? 1 : 0);

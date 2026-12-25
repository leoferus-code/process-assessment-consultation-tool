// Checks one project file the way a careful editor would: first what is wrong, then remarks about the wording.
//   npm run validate kits/<name>
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { partsMissing, readTemplate, reachLevels, shareTemplate } from "../engine/src/index.ts";
import { startAbouts } from "../engine/src/load.ts";
import { ABOUTS } from "../parts/list.about.ts";

const given = process.argv[2], file = given && (given.endsWith(".json") ? resolve(given) : join(resolve(given), "template.json"));
if (!file || !existsSync(file)) { console.error("\nUse it like this: npm run validate kits/<name>\n"); process.exit(1); }
const { parts, broken } = await startAbouts(ABOUTS, 5000, (id, e) => console.error(id, e)), r = readTemplate(readFileSync(file, "utf8"), parts); if (broken.length) process.exit(1);
if (!r.template) { console.log(`\nWrong, and must be fixed:\n${r.problems.map(p => `  - ${p.message} (${p.at})`).join("\n")}\n`); process.exit(1); }
const t = r.template, remarks = [], say = (q, what) => remarks.push(`Question ${q.id}: ${what}`), PROMISES = /\b(guarantee[sd]?|proven|always works|best[- ]in[- ]class|world[- ]class|100% (safe|anonymous)|completely anonymous)\b/i;
for (const q of t.items ?? []) {
  const text = q.text ?? "", words = text.split(/\s+/).length;
  if (words > 28) say(q, `it has ${words} words. Can it be shorter?`);
  if (/\b(and\/or|as well as)\b/i.test(text)) say(q, "it may ask two things at once.");
  if (/\b(not|never|no)\b.*\b(not|never|no|un\w+)\b/i.test(text)) say(q, "two negatives in one question are hard to answer.");
  if (/\b(don't you|wouldn't you|obviously|of course|surely)\b/i.test(text)) say(q, "it leans toward one answer.");
  if (PROMISES.test(text)) say(q, "it makes a promise nobody can check.");
  if (/\b(your name|date of birth|social security|home address|phone number|email address)\b/i.test(text)) say(q, "it asks for something personal. Is that needed?");
  if ((q.mustHave || q.critical) && q.type !== "text" && !q.fix && !(t.rules ?? []).some(x => x.kind === "flag" || x.kind === "tier")) say(q, "it is very important, but nothing says what to do when the answer is low.");
}
for (const s of t.sections ?? []) if (!(t.items ?? []).some(q => q.section === s.id)) remarks.push(`The section "${s.name}" has no questions.`);
for (const x of reachLevels(t)) if (!x.reached) remarks.push(`No form seems able to end at the level "${x.level}".`);
for (const x of t.sources ?? []) if (x.status !== "approved") remarks.push(`The source "${x.title}" still has to be checked.`);
for (const id of partsMissing(t, parts)) remarks.push(`It asks for a part called "${id}", which this copy of PACT doesn't have. Is the name right?`);
const share = shareTemplate(t); for (const p of [...share.refused, ...share.look]) remarks.push(p.message);
console.log(`\n${t.identity?.name ?? t.id}, version ${t.version}: ${(t.items ?? []).length} questions. Nothing is wrong with the file.`);
console.log(remarks.length ? `\nRemarks, for a person to decide:\n${remarks.map(x => `  - ${x}`).join("\n")}\n` : "No remarks about the wording.\n");

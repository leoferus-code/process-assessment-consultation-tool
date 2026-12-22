// Builds the clickable prototype. Run: npm run prototype
//   All examples:   npm run prototype
//   Only some:      npm run prototype -- <folder in kits/> <another folder>
// Reads kits/ as data, runs the self-test, and writes one self-contained page: prototype/dist/index.html.
// Stops with an error if a self-test case fails or a topic word is found in prototype/src.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runTests } from "./tests/run.js";

const HERE = dirname(fileURLToPath(import.meta.url)), KITS = join(HERE, "../kits");
const text = p => readFileSync(p, "utf8").replaceAll("\r\n", "\n");
const read = p => (existsSync(p) ? text(p) : null);
const json = p => (existsSync(p) ? JSON.parse(text(p)) : null);

// ---------- 1. Read the examples ----------

// Demo files were written before the engine existed, and their shapes differ. This turns them into one
// shape by looking for the template's own perspective ids, so no example needs its own code.
function collectionsFrom(data, template) {
  const perspectives = (template.organization?.perspectives || []).map(p => p.id);
  if (!data || !perspectives.length) return [];
  const lists = Object.values(data).filter(v => Array.isArray(v) && v.length && typeof v[0] === "object");
  return lists.flat().flatMap(entry => {
    if (entry.submissions) return [entry];
    if (!perspectives.some(p => entry[p]?.state)) return [];
    const details = Object.entries(entry).filter(([k, v]) => k !== "label" && typeof v === "string").map(([, v]) => v);
    return [{ id: entry.label, label: entry.label, details, scope: "full", submissions: perspectives.filter(p => entry[p]).map(p => ({ perspective: p, ...entry[p] })) }];
  });
}
// "4 of 4 teams" style results become numbers. Anything else means there was not enough evidence.
function followUpsFrom(data) {
  return (data?.followUps || []).map(f => {
    const count = Object.values(f).map(v => String(v).match(/^(\d+) of (\d+)$/)).find(Boolean);
    return { event: f.event, visit: f.visit, met: count ? Number(count[1]) : null, of: count ? Number(count[2]) : null };
  });
}

const chosen = process.argv.slice(2);
const folders = readdirSync(KITS).filter(d => existsSync(join(KITS, d, "template.json")) && (!chosen.length || chosen.includes(d)));
const missing = chosen.filter(c => !folders.includes(c));
if (missing.length) { console.error(`\nNo template found in kits/ for: ${missing.join(", ")}\n`); process.exit(1); }

const kits = folders.map(d => {
  const at = f => join(KITS, d, f), template = json(at("template.json")), demo = json(at("demo-data.json"));
  const regression = existsSync(at("regression")) ? readdirSync(at("regression")).filter(f => f.endsWith(".json")).map(f => json(at("regression/" + f))) : [];
  return {
    id: template.id, template,
    collections: [demo, ...regression].flatMap(x => collectionsFrom(x, template)),
    followUps: followUpsFrom(demo),
    hasDemoData: Boolean(demo),
    docs: { expected: read(at("expected-results.md")), priority: read(at("regression/priority-cases.md")) },
  };
});

// ---------- 2. No topic words in the prototype's own code ----------

const words = new Set();
for (const d of readdirSync(KITS)) {
  const t = json(join(KITS, d, "template.json"));
  if (!t) continue;
  const org = t.organization || {};
  for (const w of [d, t.id, t.identity.name, ...Object.values(t.terms || {}),
    ...[org.roles, org.teams, org.perspectives, t.sections].flatMap(l => (l || []).map(x => x.label || x.name))])
    if (typeof w === "string" && w.length >= 5) words.add(w.toLowerCase());
}
const topicHits = [];
for (const f of readdirSync(join(HERE, "src"))) {
  const lines = text(join(HERE, "src", f)).toLowerCase().split("\n");
  for (const w of words) {
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?\\b`);
    lines.forEach((line, n) => { if (re.test(line)) topicHits.push(`prototype/src/${f}:${n + 1}: "${w}"`); });
  }
}

// ---------- 3. Self-test ----------

const tested = kits.some(k => k.docs.priority);
const results = tested ? runTests(kits) : [];
const failed = results.filter(r => !r.pass);

// ---------- 4. One self-contained page ----------

const script = [["src", "logic.js"], ["src", "start.js"], ["src", "start-screens.js"], ["tests", "run.js"], ["src", "app.js"]].map(([dir, f]) =>
  `(() => {\n${text(join(HERE, dir, f))
    .replace(/^import \{([^}]+)\} from "[^"]+";$/gm, "const {$1} = window.PACT;")
    .replace(/^export (function|const) (\w+)/gm, (_, kind, name) => (kind === "function" ? `window.PACT.${name} = ${name};\nfunction ${name}` : `const ${name} = window.PACT.${name}`))}\n})();`).join("\n");
const inline = s => s.replaceAll("</script", "<\\/script").replaceAll("<!--", "<\\!--");
const page = text(join(HERE, "src/index.html"))
  .replace("/*STYLE*/", () => text(join(HERE, "src/style.css")))
  .replace("/*KITS*/", () => JSON.stringify(kits).replaceAll("<", "\\u003c"))
  .replace("/*EXAMPLE*/", () => JSON.stringify(json(join(HERE, "content/start-example.json"))).replaceAll("<", "\\u003c"))
  .replace("/*SCRIPT*/", () => inline(script));

console.log("\nPACT prototype\n");
console.log(`Examples loaded: ${kits.length} (${folders.join(", ")})`);
console.log(tested ? `Self-test: ${results.length - failed.length} of ${results.length} checks pass` : "Self-test: not run, because the example that holds the test cases was not chosen.");
for (const r of failed) console.log(`  FAIL  ${r.group} | ${r.name}\n        got:  ${r.got}\n        want: ${r.want}`);
console.log(topicHits.length ? `Topic words in prototype/src: ${topicHits.length}` : `Topic words in prototype/src: none (${words.size} words checked)`);
for (const h of topicHits) console.log("  " + h);
if (failed.length || topicHits.length) { console.log("\nNot built. Fix the lines above first.\n"); process.exit(1); }
mkdirSync(join(HERE, "dist"), { recursive: true });
writeFileSync(join(HERE, "dist/index.html"), page);
console.log("\nBuilt: prototype/dist/index.html\n");

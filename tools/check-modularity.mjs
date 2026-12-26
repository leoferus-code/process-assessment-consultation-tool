// Modularity check. Run: npm run check:modularity   (or: node tools/check-modularity.mjs)
// Reads kits/ and any engine folder. Changes nothing. Prints plain-language results.
// The rules it enforces are written in docs/v3/MODULARITY.md. Change both together.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const KITS = join(ROOT, "kits");

// 1. The one shared shape. Every template uses only these top-level sections.
const META = ["schema", "id", "version", "status", "note"];
const SECTIONS = [
  "identity", "terms", "organization", "privacy", "stages", "scales", "sections", "items",
  "forms", "collection", "measures", "rules", "comparison", "briefs", "reports", "sources", "layouts", "scaleMaps", "actions",
  "content", "modules",
];
const ALLOWED = new Set([...META, ...SECTIONS]);

// Where each drifted key belongs in the shared shape.
const HOME = {
  roles: "organization.roles", roleGroups: "organization.teams", people: "organization.roles",
  perspectives: "organization.perspectives", official: "organization.official (written as a rule)",
  access: "privacy.access (a list keyed by role id)", participation: "privacy",
  scale: "scales (a list, so items can point at one by id)", stageRules: "stages",
  bands: "rules (kind: band)", caps: "rules (kind: cap)", scoring: "measures and rules",
  meters: "measures", measuresOverTime: "measures", performance: "rules",
  fixOrder: "rules (kind: sort)", topFixes: "reports", notSureFixPrefix: "content",
  datedPanels: "content", process: "content (process map)", scopes: "collection.scopes",
  rounds: "collection.rounds", cadence: "collection.cadence", analysis: "briefs",
  reviewerQueue: "reports", coaching: "modules (coaching)", assessmentQuality: "modules",
  actionPlanExample: "actions", weightsStatus: "status", scopeMapStatus: "status",
  pendingFromBaseline: "the kit README or CHANGELOG (planning notes are not runtime data)",
  sizing: "the kit README (planning notes are not runtime data)",
  mockupsForPitch: "the kit README (planning notes are not runtime data)",
};

// 2. Keys whose values are rules. A rule must be data, not a sentence.
const RULE_KEYS = new Set([
  "rule", "effect", "trigger", "levels", "ties", "unranked", "fixOrder", "action", "when", "then",
]);
// The shared list of rule kinds (MODULARITY.md, rule 2). Add to it only through rule 5.
const RULE_KINDS = new Set(["band", "cap", "select", "sort", "tier", "flag", "gap", "require", "suppress"]);
const isSentence = s => typeof s === "string" && s.trim().split(/\s+/).length >= 4;

// 3. Words that must never appear in engine code (plus every kit id, role and term, added below).
const BANNED = ["vmpi", "dealer", "technician", "advisor", "service manager", "instructor", "wholesale"];
const ENGINE_DIRS = ["engine", "src", "app", "worker", "packages", "server", "web", "parts"];

const problems = [];
const add = (where, what, fix) => problems.push({ where, what, fix });
const rel = p => relative(ROOT, p).replaceAll("\\", "/");

function walk(node, path, visit) {
  if (Array.isArray(node)) node.forEach((v, i) => { visit(v, path, i); walk(v, path, visit); });
  else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) { visit(v, [...path, k]); walk(v, [...path, k], visit); }
}

// ---- Kits ----
const kitDirs = existsSync(KITS) ? readdirSync(KITS).filter(d => statSync(join(KITS, d)).isDirectory()) : [];
const templates = [];
for (const d of kitDirs) {
  const dir = join(KITS, d), file = join(dir, "template.json");
  if (!existsSync(file)) {
    if (!existsSync(join(dir, "README.md"))) add(rel(dir), "has no README.md and no template.json", "Add a README that says what this folder is.");
    continue; // a test folder, such as blank-unseen-topic
  }
  for (const f of ["README.md", "CHANGELOG.md"])
    if (!existsSync(join(dir, f))) add(rel(dir), `is missing ${f}`, `Add ${f}. Every saved example needs one (kits/README.md).`);
  let t;
  try { t = JSON.parse(readFileSync(file, "utf8")); } catch (e) { add(rel(file), "is not valid JSON", e.message); continue; }
  templates.push({ dir: d, file, t });

  for (const k of META.slice(0, 3)) if (!(k in t)) add(rel(file), `has no "${k}"`, `Add "${k}" at the top.`);
  const clash = templates.find(x => x.t.id && x.t.id === t.id && x.dir !== d);
  if (clash) add(rel(file), `id "${t.id}" is also used by kits/${clash.dir}`, "Every kit needs its own id, because results record it.");

  // Shape drift
  for (const k of Object.keys(t)) if (!ALLOWED.has(k))
    add(rel(file), `uses its own top-level section "${k}"`, `Move it into ${HOME[k] || "one of the shared sections"} (docs/v3/MODULARITY.md, rule 1).`);

  // Rules written as sentences
  walk(t, [], (v, path, i) => {
    const key = path[path.length - 1];
    if (!RULE_KEYS.has(key)) return;
    if (i === undefined && isSentence(v)) add(rel(file), `rule at "${path.join(".")}" is a sentence: "${v.slice(0, 70)}"`, "Write it as a typed rule with kind, when and then. Keep the sentence in \"explain\" (rule 2).");
    if (i !== undefined && isSentence(v)) add(rel(file), `rule at "${path.join(".")}[${i}]" is a sentence: "${v.slice(0, 70)}"`, "Write it as a typed rule with kind, when and then. Keep the sentence in \"explain\" (rule 2).");
  });
  walk(t, [], (v, path) => {
    if (path[path.length - 1] !== "rules" || !Array.isArray(v)) return;
    v.forEach((r, i) => {
      const at = `${path.join(".")}[${i}]`;
      if (!r || !r.kind) add(rel(file), `${at} has no "kind"`, "Every rule names one kind from the shared rule vocabulary (rule 2).");
      else if (!RULE_KINDS.has(r.kind)) add(rel(file), `${at} uses the kind "${r.kind}", which is not in the shared list`, `Use one of: ${[...RULE_KINDS].join(", ")}. Or add a new kind through rule 5.`);
      if (r && !r.explain) add(rel(file), `${at} has no "explain"`, "Every rule needs one plain sentence that explains it (rule 2).");
    });
  });
}

// Role and perspective ids used as object keys (topic words baked into the shape)
const ids = new Set();
for (const { t } of templates) {
  const org = t.organization || {};
  for (const list of [t.roles, t.people, t.perspectives, org.roles, org.perspectives]) for (const r of list || []) if (r && r.id) ids.add(String(r.id).toLowerCase());
}
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase()).toLowerCase();
const idForms = new Set([...ids].flatMap(id => [id, id + "s", camel(id), camel(id) + "s"]));
for (const { file, t } of templates) {
  walk(t, [], (v, path) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return;
    const hits = Object.keys(v).filter(k => idForms.has(k.toLowerCase()));
    if (hits.length) add(rel(file), `"${path.join(".") || "(top)"}" uses role names as keys: ${hits.join(", ")}`, "Use a list of entries that each name a role id, so the shape is the same for every topic (rule 3).");
  });
}

// ---- Engine ----
// Ordinary computer words that happen to hold a topic word. Everything else is matched anywhere, even inside a longer name.
const ORDINARY = /\b(no-store|restor(e|es|ed|ing)|stored|storing|storage|getstore|isdirectory|director(y|ies))\b/g;
const words = new Set(BANNED);
for (const { dir, t } of templates) {
  words.add(dir.toLowerCase());
  const org = t.organization || {};
  for (const list of [t.roles, t.people, t.perspectives, org.roles, org.perspectives]) for (const r of list || []) if (r?.label && r.label.length >= 5) words.add(r.label.toLowerCase());
  for (const v of Object.values(t.terms || {})) if (typeof v === "string" && v.length >= 5) words.add(v.toLowerCase());
}
const engineDirs = ENGINE_DIRS.map(d => join(ROOT, d)).filter(existsSync);
let engineFiles = 0;
function scan(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (f === "node_modules" || f.startsWith(".")) continue;
    if (statSync(p).isDirectory()) { scan(p); continue; }
    if (!/\.(m?[jt]sx?|html|css|json|sql|toml)$/.test(f)) continue;
    engineFiles++;
    const text = readFileSync(p, "utf8").toLowerCase().replace(ORDINARY, "");
    for (const w of words) if (text.includes(w)) add(rel(p), `contains the topic word "${w}"`, "Move topic words into a kit (AGENTS.md, rule 4).");
    for (const { dir: kid } of templates) if (new RegExp(`['"\`]${kid}['"\`]`).test(text)) add(rel(p), `names the kit "${kid}" in code`, "The engine must never branch on a kit id (rule 4).");
  }
}
engineDirs.forEach(scan);

// ---- Report ----
console.log("\nPACT modularity check\n");
console.log(`Kits checked: ${templates.length} (${templates.map(x => x.dir).join(", ") || "none"})`);
console.log(engineDirs.length ? `Engine files checked: ${engineFiles}` : "Engine: not built yet, so the word check had nothing to scan.");
if (!problems.length) { console.log("\nAll clear. Every kit uses the shared shape, and the engine has no topic words.\n"); process.exit(0); }
const byWhere = {};
for (const p of problems) (byWhere[p.where] ||= []).push(p);
for (const [where, list] of Object.entries(byWhere)) {
  console.log(`\n${where}: ${list.length} problem${list.length > 1 ? "s" : ""}`);
  for (const p of list) console.log(`  - ${p.what}\n      Fix: ${p.fix}`);
}
console.log(`\nTotal: ${problems.length} problems. See docs/v3/MODULARITY.md.\n`);
process.exit(1);

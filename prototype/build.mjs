// Builds the clickable prototype. Run: npm run prototype
//   All examples:   npm run prototype
//   Only some:      npm run prototype -- <folder in kits/> <another folder>
// Reads kits/ as data, runs the self-test, and writes one self-contained page: prototype/dist/index.html.
// Stops with an error if a self-test case fails or a topic word is found in prototype/src.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";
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
    return [{ id: entry.label, label: entry.label, details, groups: Object.fromEntries(Object.entries(entry).filter(([k, v]) => k !== "label" && typeof v === "string")), scope: "full", submissions: perspectives.filter(p => entry[p]).map(p => ({ perspective: p, ...entry[p] })) }];
  });
}
// "4 of 4 teams" style results become numbers. Anything else means there was not enough evidence.
function followUpsFrom(data) {
  return (data?.followUps || []).map(f => {
    const count = Object.values(f).map(v => String(v).match(/^(\d+) of (\d+)$/)).find(Boolean);
    return { event: f.event, visit: f.visit, met: count ? Number(count[1]) : null, of: count ? Number(count[2]) : null };
  });
}

// Extra made-up material for one example lives in prototype/content/<folder>.json. "@a.b" is read from the example's own demo data.
function materialFor(folder, demo) {
  const resolve = v => typeof v === "string" && v.startsWith("@") ? v.slice(1).split(".").reduce((o, k) => { if (!(k in o)) throw new Error(`${folder}: ${v} is not in the demo data`); return o[k]; }, demo)
    : Array.isArray(v) ? v.map(resolve) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)])) : v;
  return resolve(json(join(HERE, "content", folder + ".json")) || {});
}
// Gives each demo subject a made-up name, a date, notes and a wrap-up. The ratings always come from kits/.
function addPeople(collections, d, template) {
  if (!d.people) return;
  const critical = template.items.filter(i => i.critical).map(i => i.id);
  const later = (date, days) => new Date(Date.parse(date + "T12:00:00Z") + days * 864e5).toISOString().slice(0, 10);
  for (const c of collections) {
    const p = d.people[c.id];
    if (!p) continue;
    c.groups = Object.fromEntries(Object.entries(c.groups).map(([k, v]) => [k, d.places[v] || v]));
    Object.assign(c, { name: p.name, date: p.date, details: Object.values(c.groups), observer: d.cast.manager });
    for (const s of c.submissions) {
      const answers = s.answers || {}, side = s.perspective, sent = s.state === "submitted";
      s.evidence = Object.fromEntries(Object.entries(p.notes).filter(([id]) => answers[id]).map(([id, n]) => [id, n[side]]));
      if (side === template.comparison.direction.minus) for (const [id, text] of Object.entries(d.everyLow)) if (answers[id] === "1") s.evidence[id] ||= text;
      if (!sent) continue;
      const urgent = critical.some(id => answers[id] === "1"), names = d.summary[side];
      const wrap = { ...p.wrap, due: later(p.date, urgent ? 1 : 14), talk: side === template.comparison.direction.minus ? (urgent ? d.talk.urgent : d.talk.normal) : d.talk.self };
      s.summary = Object.fromEntries(Object.entries(names).map(([k, label]) => [label, wrap[k]]));
    }
  }
}
// Answers written as "everyone said this, except here" become full answers.
const spread = (template, r) => ({ ...r, answers: Object.fromEntries(template.items.map(i => [i.id, r.except?.[i.id] ?? r.base])) });

const chosen = process.argv.slice(2);
const folders = readdirSync(KITS).filter(d => existsSync(join(KITS, d, "template.json")) && (!chosen.length || chosen.includes(d)));
const missing = chosen.filter(c => !folders.includes(c));
if (missing.length) { console.error(`\nNo template found in kits/ for: ${missing.join(", ")}\n`); process.exit(1); }

const kits = folders.map(d => {
  const at = f => join(KITS, d, f), template = json(at("template.json")), demo = json(at("demo-data.json"));
  const regression = existsSync(at("regression")) ? readdirSync(at("regression")).filter(f => f.endsWith(".json")).map(f => json(at("regression/" + f))) : [];
  const demoText = materialFor(d, demo);
  const collections = [demo, ...regression].flatMap(x => collectionsFrom(x, template));
  addPeople(collections, demoText, template);
  if (demoText.responses) demoText.responses = demoText.responses.map(r => spread(template, r));
  for (const u of demoText.units || []) if (u.responses) u.responses = u.responses.map(r => spread(template, r));
  if (demoText.sharedOnly) demoText.sharedOnly.earlier = spread(template, demoText.sharedOnly.earlier);
  return {
    id: template.id, template, demo: demoText, collections,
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
const ran = results.filter(r => !r.skip), failed = ran.filter(r => !r.pass);

// ---------- The review pack, read from its own document so there is only one copy ----------

function reviewFrom(md) {
  const safe = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "$1");
  const html = body => body.trim().split(/\n\n+/).map(b => { const lines = b.split("\n"), kind = lines.every(l => /^- /.test(l)) ? "ul" : lines.every(l => /^\d+\. /.test(l)) ? "ol" : "";
    if (kind) return `<${kind}>${lines.map(l => `<li>${safe(l.replace(/^(- |\d+\. )/, ""))}</li>`).join("")}</${kind}>`;
    if (lines.some(l => /^- /.test(l))) { const at = lines.findIndex(l => /^- /.test(l)); return `<p>${safe(lines.slice(0, at).join(" "))}</p><ul>${lines.slice(at).map(l => `<li>${safe(l.slice(2))}</li>`).join("")}</ul>`; }
    return `<p>${safe(lines.join(" "))}</p>`; }).join("");
  const [head, ...rest] = md.split(/\n## /), sections = rest.map(s => { const at = s.indexOf("\n"), [intro, ...parts] = s.slice(at).split(/\n### /); return { title: s.slice(0, at), html: html(intro), decisions: parts.map(d => { const n = d.indexOf("\n"), [, no, title] = d.slice(0, n).match(/^Decision (\d+): (.+)$/); return { no: Number(no), title, html: html(d.slice(n)) }; }) }; });
  return { approved: head.includes("**Approved by "), intro: html(head.replace(/^# .+\n/, "")), sections };
}

// ---------- 4. One self-contained page ----------

// The calculations live in engine/src, in TypeScript. The page gets the same files with the type notes taken out. Order matters: a file comes after the ones it uses.
const ENGINE = ["conditions", "privacy", "priority", "template", "compare", "actions", "scores", "teams", "briefs", "codes"], engineDir = join(HERE, "../engine/src");
const unlisted = readdirSync(engineDir).map(f => f.replace(/\.ts$/, "")).filter(f => !["types", "index", ...ENGINE].includes(f));
if (unlisted.length) { console.error(`\nengine/src has files the page doesn't load yet: ${unlisted.join(", ")}. Add them to ENGINE in prototype/build.mjs.\n`); process.exit(1); }
const asPlain = (dir, f) => (f.endsWith(".ts") ? stripTypeScriptTypes(text(join(engineDir, f))) : text(join(HERE, dir, f)));
const pieces = [...ENGINE.map(f => ["engine", f + ".ts"]), ["src", "start.js"], ["src", "ui.js"], ["src", "keep.js"], ["src", "units.js"], ["src", "upload.js"], ["src", "start-screens.js"], ["src", "collect.js"], ["src", "compare.js"], ["src", "results.js"], ["src", "teams.js"], ["src", "build-screens.js"], ["src", "plan.js"], ["src", "help.js"], ["src", "setup.js"], ["src", "ai.js"], ["src", "owner-test.js"], ["src", "review.js"], ["tests", "run.js"], ["src", "app.js"]].map(([dir, f]) =>
  `(() => {\n${asPlain(dir, f)
    .replace(/^import \{([^}]+)\} from "[^"]+";$/gm, "const {$1} = window.PACT;")
    .replace(/^export (async function|function|const) (\w+)/gm, (_, kind, name) => (kind !== "const" ? `window.PACT.${name} = ${name};\n${kind} ${name}` : `const ${name} = window.PACT.${name}`))}\n})();`);
const script = pieces.join("\n");
// The page joins every file into one. Run the self-test again on the joined code, so a joining mistake can't hide.
if (tested) {
  const box = { window: { PACT: {} }, location: { href: "" }, console, structuredClone };
  box.kits = JSON.stringify(kits);
  const again = vm.runInNewContext(`${pieces.slice(0, -1).join("\n")}\nwindow.PACT.runTests(JSON.parse(kits))`, box);
  for (const r of again) if (!r.pass) failed.push({ ...r, group: `Joined page, ${r.group}` });
  if (again.length !== results.length) failed.push({ group: "Joined page", name: "Same number of checks", got: String(again.length), want: String(results.length) });
}
const inline = s => s.replaceAll("</script", "<\\/script").replaceAll("<!--", "<\\!--");
const page = text(join(HERE, "src/index.html"))
  .replace("/*STYLE*/", () => text(join(HERE, "src/style.css")))
  .replace("/*KITS*/", () => JSON.stringify(kits).replaceAll("<", "\\u003c"))
  .replace("/*EXAMPLE*/", () => JSON.stringify({ ...json(join(HERE, "content/start-example.json")), common: json(join(HERE, "content/common.json")), setup: json(join(HERE, "content/setup.json")), review: reviewFrom(text(join(HERE, "../docs/v3/phase-1/GATE-REVIEW.md"))) }).replaceAll("<", "\\u003c"))
  .replace("/*SCRIPT*/", () => inline(script));

console.log("\nPACT prototype\n");
console.log(`Examples loaded: ${kits.length} (${folders.join(", ")})`);
console.log(tested ? `Self-test: ${ran.length - failed.length} of ${ran.length} checks pass (${results.length - ran.length} lines listed as not tested here)` : "Self-test: not run, because the example that holds the test cases was not chosen.");
for (const r of failed) console.log(`  FAIL  ${r.group} | ${r.name}\n        got:  ${r.got}\n        want: ${r.want}`);
console.log(topicHits.length ? `Topic words in prototype/src: ${topicHits.length}` : `Topic words in prototype/src: none (${words.size} words checked)`);
for (const h of topicHits) console.log("  " + h);
if (failed.length || topicHits.length) { console.log("\nNot built. Fix the lines above first.\n"); process.exit(1); }
mkdirSync(join(HERE, "dist"), { recursive: true });
writeFileSync(join(HERE, "dist/index.html"), page);
console.log("\nBuilt: prototype/dist/index.html\n");

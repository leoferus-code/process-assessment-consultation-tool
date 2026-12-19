// Build the intake site from a kit. Run: node build.mjs [path-to-kit]
// Client kits live in the private repo, for example: node build.mjs ../../../pact-private-archive/kits/<name>
// Refuses a broken round with a plain reason.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRound } from "./src/rules.js";

const here = dirname(fileURLToPath(import.meta.url));
const stop = msg => { console.error("Build stopped: " + msg); process.exit(1); };
if (!process.argv[2] && !process.env.KIT) stop("say which kit to build: node build.mjs <path-to-kit>, or set KIT. Client kits live in the private repo.");
const kitDir = resolve(process.argv[2] || process.env.KIT);
const read = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { stop(f + " could not be read (" + e.message + ")."); } };

// 1. The kit
if (!existsSync(join(kitDir, "kit.json"))) stop("no kit.json in " + kitDir);
const kit = read(join(kitDir, "kit.json"));
for (const k of ["id", "version", "name"]) if (!kit[k]) stop("kit.json needs \"" + k + "\".");
if (!kit.client?.id || !kit.client?.contact) stop("kit.json needs client.id and client.contact.");
if (!kit.owner?.name) stop("kit.json needs owner.name.");

// 2. The rounds, in number order
const dir = join(kitDir, "intake");
const files = existsSync(dir) ? readdirSync(dir).filter(f => /^round-\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6))) : [];
if (!files.length) stop("no intake/round-N.json files in the kit.");
const rounds = files.map(f => read(join(dir, f)));
const problems = rounds.flatMap((r, i) => checkRound(r, files[i]));
const ids = rounds.map(r => r.id); if (new Set(ids).size !== ids.length) problems.push("two rounds share an id.");
if (problems.length) stop("\n- " + problems.join("\n- "));

// 3. The engine must not carry topic or client words (AGENTS.md rule 4).
// Client names are kept out of public code: they are read from the private repo's private-words.txt when it is present.
const wordsFile = process.env.PACT_PRIVATE_WORDS || process.env.PRIVATE_WORDS || join(here, "../../../pact-private-archive/private-words.txt");
const words = ["vmpi", ...(existsSync(wordsFile) ? readFileSync(wordsFile, "utf8").split(/\r?\n/).map(w => w.trim()).filter(w => w && !w.startsWith("#")) : [])];
if (!existsSync(wordsFile)) console.warn("Note: no private-words.txt found, so only the built-in words were checked.");
const banned = new RegExp("\\b(" + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "i");
for (const f of readdirSync(join(here, "src"))) if (f !== "kit.gen.js" && banned.test(readFileSync(join(here, "src", f), "utf8"))) stop("src/" + f + " contains a topic word. Topic words belong in the kit.");

// 4. Write the built kit for the server, and the pages
const built = new Date().toISOString();
writeFileSync(join(here, "src/kit.gen.js"), "// Made by build.mjs from " + kit.id + ". Do not edit.\nexport default " + JSON.stringify({kit, rounds, built}) + ";\n");
const pub = join(here, "public"); mkdirSync(pub, {recursive:true});
copyFileSync(join(here, "src/client.html"), join(pub, "index.html"));
copyFileSync(join(here, "src/admin.html"), join(pub, "admin.html"));
for (const f of ["style.css", "ui.js", "client.js", "admin.js"]) copyFileSync(join(here, "src", f), join(pub, f));
// The server also carries the pages itself, so a deploy needs no separate file upload.
const pages = {"/": "index.html", "/admin": "admin.html", "/style.css": "style.css", "/ui.js": "ui.js", "/client.js": "client.js", "/admin.js": "admin.js"};
writeFileSync(join(here, "src/pages.gen.js"), "// Made by build.mjs. Do not edit.\nexport default " + JSON.stringify(Object.fromEntries(Object.entries(pages).map(([u, f]) => [u, readFileSync(join(pub, f), "utf8")]))) + ";\n");

const open = rounds.filter(r => r.published).map(r => r.id);
console.log("Built " + kit.id + " v" + kit.version + ": " + rounds.length + " round(s); published: " + (open.join(", ") || "none") + ".");

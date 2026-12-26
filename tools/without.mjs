// Proves that a part can be taken out: runs the checks on a copy of the project without that folder. It changes nothing here.
//   node tools/without.mjs <part> [another part]   without all of these together. Takes about as long as npm run check.
//   node tools/without.mjs --each [how many]       every part by itself, 3 copies at a time. A copy that fails is tried once more, alone, because a busy computer can make a timed test fail.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), all = readdirSync(join(root, "parts"), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
if (process.argv[2] === "--each") {
  const many = Math.max(1, Math.min(6, Number(process.argv[3]) || 3)), left = [...all], bad = [], start = Date.now(), time = at => `${Math.round((Date.now() - at) / 1000)} s`;
  const one = part => new Promise(done => { const at = Date.now(); let said = ""; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), part], { cwd: root }); for (const s of [c.stdout, c.stderr]) s.on("data", d => { said += d; }); c.on("close", code => { console.log(`${code ? "FAILED" : "ok    "} without ${part}, ${time(at)}${code ? `. ${(said.match(/^FAILED .*$/gm) ?? ["It stopped early"]).join(". ")}` : ""}`); done(code ? said : null); }); });
  await Promise.all(Array.from({ length: many }, async () => { for (let p; (p = left.shift()); ) if (await one(p)) bad.push(p); }));
  const sure = []; for (const p of bad) { console.log(`Once more, alone: ${p}`); const said = await one(p); if (said) sure.push([p, said]); }
  for (const [p, said] of sure) console.log(`\n######## Without ${p} ########\n${said}`);
  console.log(`\n${sure.length ? `Can't be taken out: ${sure.map(([p]) => p).join(", ")}` : `Each of the ${all.length} parts can be taken out${bad.length ? `. Only the second time, alone: ${bad.join(", ")}` : ""}`}. ${time(start)}.`);
  process.exit(sure.length ? 1 : 0);
}
const parts = process.argv.slice(2), wrong = parts.filter(p => !all.includes(p));
if (!parts.length || wrong.length) { console.error(wrong.length ? `There is no part called ${wrong.join(", ")}.` : "Use it like this: node tools/without.mjs <part>, or --each for every part by itself"); process.exit(1); }
const folder = mkdtempSync(join(tmpdir(), "pact-without-")), LEAVE = new Set(["node_modules", ".git", ".wrangler", "Backup", "pictures"]);
let code = 1;
try {
  for (const f of readdirSync(root)) if (!LEAVE.has(f)) cpSync(join(root, f), join(folder, f), { recursive: true, filter: at => !LEAVE.has(at.split(/[\\/]/).at(-1)) });
  symlinkSync(join(root, "node_modules"), join(folder, "node_modules"), "junction");
  for (const p of parts) rmSync(join(folder, "parts", p), { recursive: true });
  const run = (...args) => spawnSync(process.execPath, args, { cwd: folder, stdio: "inherit", env: { ...process.env, PACT_THROWAWAY: "yes" } }).status ?? 1;
  console.log(`Without ${parts.join(", ")}:`); code = run("tools/list-parts.mjs") || run("tools/check-all.mjs", "copy");
} finally { rmSync(join(folder, "node_modules"), { recursive: false, force: true }); rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
process.exit(code);

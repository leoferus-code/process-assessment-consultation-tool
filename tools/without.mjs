// Proves that a part can be taken out: runs every check on a copy of the project without that folder. It changes nothing here.
//   node tools/without.mjs <part> [another part]        Takes about as long as npm run check.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), parts = process.argv.slice(2), wrong = parts.filter(p => !/^[a-z0-9-]+$/.test(p) || !existsSync(join(root, "parts", p)));
if (!parts.length || wrong.length) { console.error(wrong.length ? `There is no part called ${wrong.join(", ")}.` : "Use it like this: node tools/without.mjs <part>"); process.exit(1); }
const folder = mkdtempSync(join(tmpdir(), "pact-without-")), LEAVE = new Set(["node_modules", ".git", ".wrangler", "Backup", "pictures"]);
let code = 1;
try {
  for (const f of readdirSync(root)) if (!LEAVE.has(f)) cpSync(join(root, f), join(folder, f), { recursive: true, filter: at => !LEAVE.has(at.split(/[\\/]/).at(-1)) });
  symlinkSync(join(root, "node_modules"), join(folder, "node_modules"), "junction");
  for (const p of parts) rmSync(join(folder, "parts", p), { recursive: true });
  const run = (...args) => spawnSync(process.execPath, args, { cwd: folder, stdio: "inherit", env: { ...process.env, PACT_THROWAWAY: "yes" } }).status ?? 1;
  console.log(`Without ${parts.join(", ")}:`); code = run("tools/list-parts.mjs") || run("tools/check-all.mjs", "no-privacy");
} finally { rmSync(join(folder, "node_modules"), { recursive: false, force: true }); rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
process.exit(code);

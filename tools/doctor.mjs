// Setup check. Run: npm run doctor   (or: node tools/doctor.mjs)
// Reads nothing secret. Changes nothing. Prints plain-language results.
import { execSync } from "node:child_process";
import { accessSync, constants, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const results = [];
const ok = (name, detail) => results.push({ pass: true, name, detail });
const bad = (name, detail, fix) => results.push({ pass: false, name, detail, fix });
const run = cmd => { try { return execSync(cmd, { stdio: ["ignore", "pipe", "ignore"], timeout: 15000 }).toString().trim(); } catch { return null; } };

// Node.js
const [major, minor] = process.versions.node.split(".").map(Number);
major > 22 || (major === 22 && minor >= 18) ? ok("Node.js", "version " + process.versions.node)
  : bad("Node.js", "version " + process.versions.node + " is too old", "Install Node.js LTS (24 is best; 22.18 is the oldest that works) from nodejs.org.");

// npm
const npm = run("npm --version");
npm ? ok("npm", "version " + npm) : bad("npm", "not found", "Reinstall Node.js; npm comes with it.");

// git
const git = run("git --version");
if (!git) bad("Git", "not found", "Install Git (on Windows: Git for Windows).");
else {
  ok("Git", git.replace("git version ", "version "));
  run("git config user.name") ? ok("Git name", "set") : bad("Git name", "not set", "Ask your agent to set your name for commits in this project.");
  run("git config user.email") ? ok("Git email", "set") : bad("Git email", "not set", "Ask your agent to set a no-reply commit email for this project.");
}

// folder
try {
  const f = join(process.cwd(), ".doctor-write-test"); writeFileSync(f, "x"); unlinkSync(f); accessSync(process.cwd(), constants.W_OK);
  ok("Project folder", "can be written to");
} catch { bad("Project folder", "cannot be written to", "Move the project to a folder you own, such as Documents."); }

// network
async function reach(name, url) {
  try { const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10000) }); ok(name, "reachable (" + r.status + ")"); }
  catch { bad(name, "not reachable", "Check your internet connection, or ask IT whether this site is blocked."); }
}
await reach("GitHub", "https://github.com");
await reach("Cloudflare", "https://api.cloudflare.com/client/v4/");

// report
console.log("\nSetup check\n");
for (const r of results) console.log((r.pass ? "  OK    " : "  FIX   ") + r.name + ": " + r.detail + (r.pass ? "" : "\n        What to do: " + r.fix));
const n = results.filter(r => !r.pass).length;
console.log("\n" + (n ? n + " item" + (n > 1 ? "s" : "") + " to fix. Your agent can help with each one." : "Everything checked is ready.") + "\n");
console.log("Not checked here: your AI agent subscription, and your GitHub and Cloudflare sign-ins. Your agent asks you for those when needed.\n");
process.exitCode = n ? 1 : 0;

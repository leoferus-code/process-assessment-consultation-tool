// Runs every check side by side, and says only what matters. Run it before every commit: npm run check
// "copy" is only for tools/without.mjs, which works on a copy that is thrown away. It leaves out what taking a part out can't change: the privacy check and the prototype.
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), node = process.execPath, tests = dir => readdirSync(`${root}/${dir}`).filter(f => f.endsWith(".test.ts")).map(f => `${dir}/${f}`);
const partTests = readdirSync(`${root}/parts`, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(`${root}/parts/${d.name}/tests`)).flatMap(d => tests(`parts/${d.name}/tests`));
const jobs = [["Lists of parts", ["tools/list-parts.mjs", "check"]], ["Modularity", ["tools/check-modularity.mjs"]], ...(process.argv.includes("copy") ? [] : [["Privacy", ["tools/check-privacy.mjs"]], ["Prototype", ["prototype/build.mjs"]]]),
  ...["tsconfig.json", "tsconfig.tests.json", "server/tsconfig.json", "app/tsconfig.json", "parts/tsconfig.json"].map(c => [`Types ${c}`, ["node_modules/typescript/bin/tsc", "-p", c]]),
  ["Engine and kits", ["--test", "engine/tests/*.test.ts", "kits/*/tests/*.test.ts"]], ...partTests.map(f => [f, ["--test", f]]), ...tests("app/tests").map(f => [f, ["--test", f]]), ...tests("server/tests").map(f => [f, ["--test", f]])];
const start = Date.now(), failed = [];
// A few at a time, so the computer stays usable.
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job; (job = jobs.shift()); ) {
    const [name, args] = job, at = Date.now(), { code, said } = await new Promise(done => { let said = ""; const c = spawn(node, args, { cwd: root }); c.stdout.on("data", d => { said += d; }); c.stderr.on("data", d => { said += d; }); c.on("close", code => done({ code, said })); });
    console.log(`${code ? "FAILED" : "ok    "} ${name}, ${Math.round((Date.now() - at) / 1000)} s${(said.match(/ℹ (pass|fail|skipped) \d+/g) || []).map(x => x.replace("ℹ", "")).join(",")}`);
    if (code) failed.push([name, said]);
  }
}));
for (const [name, said] of failed) console.log(`\n===== ${name} =====\n${said.split("\n").filter(l => !/^\s*(✔|ℹ)/.test(l)).slice(0, 80).join("\n")}`);
console.log(`\n${failed.length ? `${failed.length} checks failed` : "Every check passed"}, in ${Math.round((Date.now() - start) / 1000)} seconds.`);
process.exit(failed.length ? 1 : 0);

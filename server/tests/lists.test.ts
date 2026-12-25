// Adding, copying or taking out a part changes only its folder and the lists that a tool writes.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = (f: string) => fileURLToPath(new URL(f, import.meta.url)), run = (...args: string[]) => new Promise<{ ok: boolean; said: string }>(done => execFile(process.execPath, [here("../../tools/list-parts.mjs"), ...args], (e, out, err) => done({ ok: !e, said: out + err })));
test("The tool finds a new part, a copy and a missing one, and says when a list is old", async () => {
  const folder = mkdtempSync(join(tmpdir(), "pact-lists-")), read = (f: string) => readFileSync(join(folder, f), "utf8");
  try {
    assert((await run(folder)).ok); assert.match(read("list.server.ts"), /SERVERS = \{\n\};/); cpSync(here("example/diary"), join(folder, "diary"), { recursive: true }); assert.match((await run("check", folder)).said, /lists are old/); assert.equal((await run("check", folder)).ok, false);
    assert((await run(folder)).ok); assert((await run("check", folder)).ok); assert.match(read("list.about.ts"), /"diary": \(\) => import\("\.\/diary\/about\.ts"\)/); cpSync(join(folder, "diary"), join(folder, "diary-2"), { recursive: true }); rmSync(join(folder, "diary-2", "app.tsx")); await run(folder); assert(read("list.server.ts").includes("diary-2") && !read("list.app.ts").includes("diary-2"));
    // A copy comes after the original in the list, also when its name comes first in the alphabet. So the original keeps its names.
    cpSync(join(folder, "diary"), join(folder, "a-diary"), { recursive: true }); await run(folder); assert.deepEqual([...read("list.about.ts").matchAll(/^  "(.+?)"/gm)].map(m => m[1]), ["diary", "diary-2", "a-diary"]); rmSync(join(folder, "a-diary"), { recursive: true });
    rmSync(join(folder, "diary"), { recursive: true }); await run(folder); assert(!read("list.about.ts").includes('"diary"')); assert.deepEqual(readdirSync(folder).sort(), ["diary-2", "list.about.ts", "list.app.ts", "list.server.ts"]);
    cpSync(join(folder, "diary-2"), join(folder, "Bad Name"), { recursive: true }); assert.match((await run(folder)).said, /small letters/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test("No part reaches into another one, or past the contract", () => {
  const root = here("../../parts/"), wrong: string[] = [], look = (dir: string, part: string) => { for (const f of readdirSync(dir, { withFileTypes: true })) { const at = `${dir}/${f.name}`; if (f.isDirectory()) { if (f.name !== "tests") look(at, part); continue; } if (!/\.tsx?$/.test(f.name)) continue; for (const [, from] of readFileSync(at, "utf8").matchAll(/(?:from|import\()\s*"([^"]+)"/g)) { const to = from!.replace(/^(\.\.?\/)+/, ""); if (from!.startsWith(".") && (from!.match(/\.\.\//g)?.length ?? 0) > at.slice(root.length).split("/").length - 2 && !/^(engine\/src\/|server\/src\/part\.ts$|app\/src\/(part\.tsx|words\.ts)$)/.test(to)) wrong.push(`${at.slice(root.length)}: ${from}`); } } };
  for (const d of readdirSync(root, { withFileTypes: true })) if (d.isDirectory()) look(`${root}${d.name}`, d.name); assert.deepEqual(wrong, []);
});

// The same tests in both places PACT must run: Node.js with SQLite, and Cloudflare's own local runtime with D1.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { cases, start } from "./contract.ts";

describe("Node.js with SQLite", () => {
  for (const [name, run] of Object.entries(cases)) test(name, async () => { const db = sqliteDatabase(":memory:"); try { await run(db); } finally { db.close(); } });
  test("What was saved is still there after a restart", async () => {
    const folder = mkdtempSync(join(tmpdir(), "pact-")), file = join(folder, "pact.db");
    try {
      const one = sqliteDatabase(file), id = await (await start(one)).createProject("Kept", { schema: "pact-template/0.3", id: "kept", version: "1.0.0", items: [{ id: "q", text: "Q?", type: "text" }] }); one.close();
      const two = sqliteDatabase(file); assert.equal((await (await start(two)).template(id)).id, "kept"); two.close();
    } finally { rmSync(folder, { recursive: true, force: true }); }
  });
});

describe("Cloudflare's runtime with D1", () => {
  let mf: Miniflare;
  before(async () => {
    const out = await build({ entryPoints: [fileURLToPath(new URL("worker.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*"], logLevel: "error" });
    mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: out.outputFiles[0]!.text, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: Object.keys(cases).map((_, n) => `DB${n}`) }));
    await mf.ready;
  });
  after(() => mf?.dispose());
  Object.keys(cases).forEach((name, n) => test(name, async () => { const r = await mf.dispatchFetch(`http://localhost/?n=${n}`); assert.equal(await r.text(), "pass"); }));
});

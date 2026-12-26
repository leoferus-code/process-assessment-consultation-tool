// The shared list inside Cloudflare's own local runtime, with D1.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { cases } from "./cases.ts";
import { pretendServer } from "./pretend-server.ts";

describe("The AI part in Cloudflare's runtime with D1", { concurrency: 4 }, () => {
  let mf: Miniflare;
  before(async () => {
    const out = await build({ entryPoints: [fileURLToPath(new URL("worker.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*"], logLevel: "error" });
    mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: out.outputFiles[0]!.text, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: Object.keys(cases).map((_, n) => `DB${n}`) }));
    await mf.ready;
  });
  after(() => mf?.dispose());
  Object.keys(cases).forEach((name, n) => test(name, async t => { const ai = await pretendServer("ollama"); try { const r = await mf.dispatchFetch(`http://localhost/?n=${n}&ai=${encodeURIComponent(ai.url)}`); const said = await r.text(); if (said.startsWith("skip: ")) return t.skip(said.slice(6)); assert.equal(said, "pass"); } finally { await ai.close(); } }));
});

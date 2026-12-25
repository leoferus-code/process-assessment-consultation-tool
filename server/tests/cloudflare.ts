// The shared tests inside Cloudflare's own local runtime, with D1. The same list runs on Node.js in node.test.ts.
// The files cloudflare-1 to cloudflare-4 each run a part of it.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { cases as records } from "./contract.ts";
import { cases as door } from "./door.ts";
import { cases as later } from "./later.ts";
import { cases as links } from "./links.ts";
import { cases as parts } from "./parts.ts";
import { cases as acting } from "./acting.ts";

const cases = { ...records, ...door, ...later, ...links, ...parts, ...acting };

// Each test has its own database, so several can run at once.
// They are split over several files, because each runtime works on one thing at a time.
export const runPart = (part: number, parts: number) => describe(`Cloudflare's runtime with D1, part ${part + 1} of ${parts}`, { concurrency: 4 }, () => {
  let mf: Miniflare;
  before(async () => {
    const out = await build({ entryPoints: [fileURLToPath(new URL("worker.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*"], logLevel: "error" });
    mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: out.outputFiles[0]!.text, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: Object.keys(cases).map((_, n) => `DB${n}`) }));
    await mf.ready;
  });
  after(() => mf?.dispose());
  Object.keys(cases).forEach((name, n) => n % parts === part && test(name, async t => { const said = await (await mf.dispatchFetch(`http://localhost/?n=${n}`)).text(); if (said.startsWith("skip: ")) return t.skip(said.slice(6)); assert.equal(said, "pass"); }));
});

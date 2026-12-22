// The shared tests inside Cloudflare's own local runtime, with D1. The same list runs on Node.js in node.test.ts.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { cases as records } from "./contract.ts";
import { cases as door } from "./door.ts";
import { claim, outside, secret } from "./outside.ts";

const cases = { ...records, ...door };

// Each test has its own database, so several can run at once.
describe("Cloudflare's runtime with D1", { concurrency: 4 }, () => {
  let mf: Miniflare;
  before(async () => {
    const out = await build({ entryPoints: [fileURLToPath(new URL("worker.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*"], logLevel: "error" });
    mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: out.outputFiles[0]!.text, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: Object.keys(cases).map((_, n) => `DB${n}`) }));
    await mf.ready;
  });
  after(() => mf?.dispose());
  Object.keys(cases).forEach((name, n) => test(name, async () => { const r = await mf.dispatchFetch(`http://localhost/?n=${n}`); assert.equal(await r.text(), "pass"); }));
});

test("The Cloudflare program, in Cloudflare's local runtime", async () => {
  const out = await build({ entryPoints: [fileURLToPath(new URL("../src/host-cloudflare.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*", "cloudflare:*"], conditions: ["workerd", "worker", "import"], logLevel: "error" }), address = "https://pact.example.com";
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: out.outputFiles[0]!.text, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: ["DB"], bindings: { PACT_ADDRESS: address, PACT_SECRET: secret, PACT_SETUP_KEY: claim.setupKey } }));
  try { await outside((path, body, headers = {}) => mf.dispatchFetch(`${address}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", "cf-connecting-ip": "9.9.9.9", ...headers }, body: JSON.stringify(body) })); } finally { await mf.dispose(); }
});

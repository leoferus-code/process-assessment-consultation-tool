// The program that would run on Cloudflare, from the outside.
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { claim, outside, secret } from "./outside.ts";

test("The Cloudflare program, in Cloudflare's local runtime", async () => {
  const out = await build({ entryPoints: [fileURLToPath(new URL("../src/host-cloudflare.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*", "cloudflare:*"], conditions: ["workerd", "worker", "import"], logLevel: "error" }), address = "https://pact.example.com";
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: out.outputFiles[0]!.text, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: ["DB"], bindings: { PACT_ADDRESS: address, PACT_SECRET: secret, PACT_SETUP_KEY: claim.setupKey } }));
  try { await outside((path, body, headers = {}) => mf.dispatchFetch(`${address}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", "cf-connecting-ip": "9.9.9.9", ...headers }, body: JSON.stringify(body) })); } finally { await mf.dispose(); }
});

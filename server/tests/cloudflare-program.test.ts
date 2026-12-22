// The program that would run on Cloudflare, from the outside.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { claim, outside, secret } from "./outside.ts";

const out = await build({ entryPoints: [fileURLToPath(new URL("../src/host-cloudflare.ts", import.meta.url))], bundle: true, format: "esm", write: false, external: ["node:*", "cloudflare:*"], conditions: ["workerd", "worker", "import"], logLevel: "error" }), script = out.outputFiles[0]!.text;

test("The Cloudflare program, in Cloudflare's local runtime", async () => {
  const address = "https://pact.example.com";
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: ["DB"], bindings: { PACT_ADDRESS: address, PACT_SECRET: secret, PACT_SETUP_KEY: claim.setupKey } }));
  try { await outside((path, body, headers = {}) => mf.dispatchFetch(`${address}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", "cf-connecting-ip": "9.9.9.9", ...headers }, body: JSON.stringify(body) })); } finally { await mf.dispose(); }
});

// Cloudflare starts several copies of the program at once. On a new site, all of them find an empty database.
test("The first visitors of a new site, at the same moment, all get an answer", async () => {
  const address = "https://pact.example.com", names = ["a", "b", "c"];
  const mf = new Miniflare(convertV4MiniflareOptions({ workers: [{ name: "front", modules: true, script: "export default { fetch: (r, env) => env[r.headers.get('x-copy')].fetch(r) }", compatibilityDate: "2026-12-01", serviceBindings: { a: "a", b: "b", c: "c" } }, ...names.map(name => ({ name, modules: true, script, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: { DB: "one-database" }, bindings: { PACT_ADDRESS: address, PACT_SECRET: secret, PACT_SETUP_KEY: claim.setupKey } }))] }));
  try {
    const ask = (n: number, path: string, body: object) => mf.dispatchFetch(`${address}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", "cf-connecting-ip": "9.9.9.9", "x-copy": names[n]! }, body: JSON.stringify(body) });
    const first = await Promise.all([0, 1, 2, 0, 1, 2].map(async n => { const r = await ask(n, "me", {}); return `${r.status} ${(await r.text()).slice(0, 200)}`; }));
    assert(first.every(r => r.startsWith("401")), first.join("\n"));
    assert.equal((await ask(1, "copy.claim", claim)).status, 200); assert.equal((await ask(2, "copy.claim", claim)).status, 404);
  } finally { await mf.dispose(); }
});

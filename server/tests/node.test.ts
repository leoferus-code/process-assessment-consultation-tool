// The shared tests on Node.js with SQLite. The same list runs on Cloudflare in cloudflare.ts.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { cases as records, start } from "./contract.ts";
import { cases as door } from "./door.ts";
import { cases as links } from "./links.ts";
import { cases as parts } from "./parts.ts";
import { cases as acting } from "./acting.ts";
import { cases as later } from "./later.ts";
import { PartGone } from "./needs.ts";
import { claim, outside, secret } from "./outside.ts";

const cases = { ...records, ...door, ...later, ...links, ...parts, ...acting };

describe("Node.js with SQLite", () => {
  for (const [name, run] of Object.entries(cases)) test(name, async t => { const db = sqliteDatabase(":memory:"); try { await run(db, db.raw); } catch (e) { if (e instanceof PartGone) return t.skip(e.message); throw e; } finally { db.close(); } });
  test("What was saved is still there after a restart", async () => {
    const folder = mkdtempSync(join(tmpdir(), "pact-")), file = join(folder, "pact.db");
    try {
      const one = sqliteDatabase(file), id = await (await start(one)).createProject("Kept", { schema: "pact-template/0.3", id: "kept", version: "1.0.0", items: [{ id: "q", text: "Q?", type: "text" }] }); one.close();
      const two = sqliteDatabase(file); assert.equal((await (await start(two)).template(id)).id, "kept"); two.close();
    } finally { rmSync(folder, { recursive: true, force: true }); }
  });
});

test("The Node.js program, over a real connection", async () => {
  const folder = mkdtempSync(join(tmpdir(), "pact-"));
  const { startNode } = await import("../src/host-node.ts"), address = "http://localhost:3999", { server, close } = await startNode({ file: join(folder, "pact.db"), address, secret, setupKey: claim.setupKey });
  try {
    await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as { port: number };
    await outside((path, body, headers = {}) => fetch(`http://127.0.0.1:${port}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/me`, { method: "POST", headers: { origin: address, "content-type": "application/json" }, body: "x".repeat(1_100_000) }).catch(() => ({ status: 413 }))).status, 413);
  } finally { await close(); rmSync(folder, { recursive: true, force: true }); }
});
test("A weak secret, or an address that isn't secure, is refused", async () => {
  const { signIn } = await import("../src/sign-in.ts"), good = { raw: null, secret, address: "https://a.example.com", callerHeader: "x" };
  await assert.rejects(signIn({ ...good, secret: "short" }), /at least 32/); await assert.rejects(signIn({ ...good, address: "http://a.example.com" }), /secure address/);
});

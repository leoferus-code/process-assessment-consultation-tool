// The shared list on Node.js with SQLite. The same list runs on Cloudflare in cloudflare.test.ts.
import { describe, test } from "node:test";
import { sqliteDatabase } from "../../../server/src/database-sqlite.ts";
import { PartGone } from "../../../server/tests/needs.ts";
import { cases } from "./cases.ts";
import { pretendServer } from "./pretend-server.ts";

describe("The AI part on Node.js with SQLite", () => {
  for (const [name, run] of Object.entries(cases)) test(name, async t => {
    const db = sqliteDatabase(":memory:"), ai = await pretendServer("ollama");
    try { await run(db, db.raw, { url: ai.url, set: async m => ai.set(m), seen: async () => ai.seen }); } catch (e) { if (e instanceof PartGone) return t.skip(e.message); throw e; } finally { db.close(); await ai.close(); }
  });
});

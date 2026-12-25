// The shared list on Node.js with SQLite. The same list runs on Cloudflare in cloudflare.test.ts.
import { describe, test } from "node:test";
import { sqliteDatabase } from "../../../server/src/database-sqlite.ts";
import { cases } from "./cases.ts";
import { pretendServer } from "./pretend-server.ts";

describe("The AI part on Node.js with SQLite", () => {
  for (const [name, run] of Object.entries(cases)) test(name, async () => {
    const db = sqliteDatabase(":memory:"), ai = await pretendServer("ollama");
    try { await run(db, db.raw, { url: ai.url, set: async m => ai.set(m), seen: async () => ai.seen }); } finally { db.close(); await ai.close(); }
  });
});

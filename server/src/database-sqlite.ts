// SQLite inside Node.js, for a client's own server, behind the shared connector.
import { DatabaseSync } from "node:sqlite";
import type { Database, Value } from "./ports.ts";

export function sqliteDatabase(file: string): Database & { close(): void; raw: DatabaseSync } {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  return {
    async all<Row>(sql: string, values: Value[] = []) { return db.prepare(sql).all(...values).map(row => ({ ...row })) as Row[]; },
    async batch(statements) {
      // The sign-in library shares this connection, and holds its own transaction open while it works on a password. Wait for it.
      for (let n = 0; db.isTransaction; n++) { if (n > 2000) throw new Error("The database is busy"); await new Promise(done => setTimeout(done, 5)); }
      db.exec("BEGIN IMMEDIATE");
      try { const changed = statements.map(s => Number(db.prepare(s.sql).run(...(s.values || [])).changes)); db.exec("COMMIT"); return changed; }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
    close() { db.close(); },
    raw: db, // for the sign-in library, which keeps its own tables in the same file
  };
}

// The tables. No table or column names a subject. Steps are only ever added at the end, never edited, so every copy can catch up.
import type { Database, Statement } from "./ports.ts";

const never = (table: string, what: "UPDATE" | "DELETE", when = "") => `CREATE TRIGGER ${table}_no_${what.toLowerCase()} BEFORE ${what} ON ${table} ${when} BEGIN SELECT RAISE(ABORT, '${table} can not be changed'); END`;
const SENT = "(SELECT state FROM forms WHERE id = OLD.form) <> 'draft'";

export const STEPS: string[][] = [[
  // A batch puts 1 here only if what it relies on is still true. Anything else stops the whole batch.
  "CREATE TABLE still_true (ok INTEGER NOT NULL CONSTRAINT still_true CHECK (ok = 1)) STRICT",
  "CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, version TEXT NOT NULL, created TEXT NOT NULL) STRICT",
  // Every version of a project's template is kept, word for word.
  "CREATE TABLE versions (project TEXT NOT NULL REFERENCES projects (id), version TEXT NOT NULL, template TEXT NOT NULL, body TEXT NOT NULL, added TEXT NOT NULL, PRIMARY KEY (project, version)) STRICT",
  never("versions", "UPDATE"),
  // A collection keeps the version it was opened with, until the end.
  "CREATE TABLE collections (id TEXT PRIMARY KEY, project TEXT NOT NULL, version TEXT NOT NULL, details TEXT NOT NULL, created TEXT NOT NULL, released TEXT, FOREIGN KEY (project, version) REFERENCES versions (project, version)) STRICT",
  "CREATE INDEX collections_project ON collections (project, created)",
  "CREATE TABLE forms (id TEXT PRIMARY KEY, collection TEXT NOT NULL REFERENCES collections (id), role TEXT, perspective TEXT, person TEXT, stage TEXT, scope TEXT, seat TEXT, state TEXT NOT NULL CHECK (state IN ('draft', 'submitted', 'locked')), revision INTEGER NOT NULL, draft TEXT NOT NULL, sent TEXT) STRICT",
  // One form for each side, unless the project allows several.
  "CREATE UNIQUE INDEX forms_seat ON forms (collection, seat)",
  "CREATE TABLE answers (form TEXT NOT NULL REFERENCES forms (id), item TEXT NOT NULL, value TEXT, missing TEXT, note TEXT, PRIMARY KEY (form, item), CHECK (value IS NOT NULL OR missing IS NOT NULL)) STRICT",
  never("answers", "UPDATE"), never("answers", "DELETE", `WHEN ${SENT}`),
  "CREATE TABLE requests (id TEXT PRIMARY KEY, form TEXT NOT NULL REFERENCES forms (id), details TEXT NOT NULL, created TEXT NOT NULL) STRICT",
  // What happened to a request or an action is a list that only grows.
  "CREATE TABLE history (about TEXT NOT NULL, place INTEGER NOT NULL, status TEXT NOT NULL, note TEXT, at TEXT NOT NULL, PRIMARY KEY (about, place)) STRICT",
  never("history", "UPDATE"),
  // A frozen report keeps its numbers, its rules version, the engine version and its date.
  "CREATE TABLE reports (id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects (id), versions TEXT NOT NULL, engine TEXT NOT NULL, body TEXT NOT NULL, made TEXT NOT NULL) STRICT",
  never("reports", "UPDATE"),
  "CREATE TABLE notes (id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects (id), kind TEXT NOT NULL CHECK (kind IN ('finding', 'action', 'review')), about TEXT, body TEXT NOT NULL, made TEXT NOT NULL) STRICT",
  "CREATE INDEX notes_project ON notes (project, kind, made)",
  never("notes", "UPDATE"),
], [
  // Who may do what. An account is an id from the sign-in library. PACT keeps no password.
  "CREATE TABLE keeper (one INTEGER PRIMARY KEY CHECK (one = 1), account TEXT NOT NULL) STRICT", // the person this copy belongs to
  "CREATE TABLE members (project TEXT NOT NULL REFERENCES projects (id), account TEXT NOT NULL, email TEXT NOT NULL, owner INTEGER NOT NULL, role TEXT, allowed TEXT NOT NULL, reach TEXT NOT NULL, PRIMARY KEY (project, account)) STRICT",
  "CREATE INDEX members_account ON members (account)",
  // Keys are kept only as a fingerprint, so a copy of the database opens nothing.
  "CREATE TABLE invitations (key TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects (id), email TEXT NOT NULL, owner INTEGER NOT NULL, role TEXT, reach TEXT NOT NULL, inviter TEXT NOT NULL, ends TEXT NOT NULL, used TEXT) STRICT",
  "CREATE TABLE seats (collection TEXT NOT NULL REFERENCES collections (id), perspective TEXT NOT NULL, account TEXT NOT NULL, form TEXT REFERENCES forms (id), PRIMARY KEY (collection, perspective, account)) STRICT",
  "CREATE TABLE links (key TEXT PRIMARY KEY, collection TEXT NOT NULL REFERENCES collections (id), role TEXT, closed INTEGER NOT NULL DEFAULT 0) STRICT",
  "ALTER TABLE forms ADD COLUMN key TEXT",
  "CREATE UNIQUE INDEX forms_key ON forms (key)",
  // When a sent form is opened again, what it said before is kept here.
  "CREATE TABLE earlier (form TEXT NOT NULL REFERENCES forms (id), revision INTEGER NOT NULL, item TEXT NOT NULL, value TEXT, missing TEXT, note TEXT, PRIMARY KEY (form, revision, item)) STRICT",
  never("earlier", "UPDATE"), never("earlier", "DELETE"),
  "CREATE TABLE themes (id TEXT PRIMARY KEY, collection TEXT NOT NULL REFERENCES collections (id), label TEXT NOT NULL, said TEXT NOT NULL, quote INTEGER) STRICT",
  // Totals move on in steps of several people, so the change between two looks never shows one person.
  "CREATE TABLE snapshots (project TEXT PRIMARY KEY REFERENCES projects (id), taken TEXT NOT NULL, body TEXT NOT NULL) STRICT",
  // Who did what, and when. It never holds an answer.
  "CREATE TABLE log (at TEXT NOT NULL, account TEXT, project TEXT, what TEXT NOT NULL, about TEXT) STRICT",
  "CREATE INDEX log_project ON log (project, at)",
  never("log", "UPDATE"), never("log", "DELETE"),
]];

// Brings a database up to date. Each step happens whole, or not at all. Running it again changes nothing.
export async function prepare(db: Database): Promise<number> {
  await db.batch([{ sql: "CREATE TABLE IF NOT EXISTS steps (step INTEGER PRIMARY KEY, at TEXT NOT NULL) STRICT" }]);
  const [last] = await db.all<{ step: number | null }>("SELECT MAX(step) AS step FROM steps"), done = last?.step ?? 0;
  if (done > STEPS.length) throw new Error("This database was made by a newer version of PACT. Update PACT first. Nothing was changed.");
  for (let i = done; i < STEPS.length; i++) await db.batch([...STEPS[i]!.map((sql): Statement => ({ sql })), { sql: "INSERT INTO steps (step, at) VALUES (?, ?)", values: [i + 1, new Date().toISOString()] }]);
  return STEPS.length;
}

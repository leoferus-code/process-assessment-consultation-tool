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
], [
  // A result from another tool keeps its own number, so bringing it in twice adds nothing.
  "ALTER TABLE forms ADD COLUMN outside TEXT",
  "ALTER TABLE forms ADD COLUMN made_with TEXT",
  "CREATE UNIQUE INDEX forms_outside ON forms (outside)",
  // After a move, a sent form still counts, but nobody can open it: PACT can't be sure the new account is the same person.
  "ALTER TABLE forms ADD COLUMN moved TEXT",
  // A round that was open when its backup was made. It never gives results, because two versions of one round could be compared.
  "ALTER TABLE collections ADD COLUMN stopped TEXT",
  // Erasing a whole project is the only way past the rules below. It happens in one step, or not at all.
  "CREATE TABLE erasing (project TEXT PRIMARY KEY) STRICT",
  "DROP TRIGGER answers_no_delete", never("answers", "DELETE", `WHEN ${SENT} AND NOT EXISTS (SELECT 1 FROM erasing)`),
  "DROP TRIGGER earlier_no_delete", never("earlier", "DELETE", "WHEN NOT EXISTS (SELECT 1 FROM erasing)"),
  "DROP TRIGGER log_no_delete", never("log", "DELETE", "WHEN NOT EXISTS (SELECT 1 FROM erasing e WHERE e.project = OLD.project)"),
], [
  // What to call the people in a project. Someone with an account has the same id here. Someone without one gets an id of their own.
  "CREATE TABLE people (project TEXT NOT NULL REFERENCES projects (id), id TEXT NOT NULL, name TEXT NOT NULL, email TEXT, role TEXT, PRIMARY KEY (project, id)) STRICT",
  // An example holds made-up answers, and every screen says so.
  "ALTER TABLE projects ADD COLUMN example INTEGER NOT NULL DEFAULT 0",
  // A private link opens one person's form on one side. It works until somebody starts with it. From then on, only that device can open the form.
  "CREATE TABLE passes (key TEXT PRIMARY KEY, collection TEXT NOT NULL REFERENCES collections (id), perspective TEXT NOT NULL, person TEXT NOT NULL, made TEXT NOT NULL, began TEXT, asked TEXT, closed INTEGER NOT NULL DEFAULT 0) STRICT",
  "CREATE INDEX passes_seat ON passes (collection, perspective, person)",
  // A picture code that takes a form along to another device. Once, and only for a few minutes.
  "ALTER TABLE forms ADD COLUMN moving TEXT",
  "ALTER TABLE forms ADD COLUMN moving_ends TEXT",
  // An invitation for someone who already answered without an account, so their results find them.
  "ALTER TABLE invitations ADD COLUMN person TEXT",
  // Changes to a project that aren't published yet. Everyone who may change the project works on the same one.
  "CREATE TABLE workings (project TEXT PRIMARY KEY REFERENCES projects (id), base TEXT NOT NULL, body TEXT NOT NULL, revision INTEGER NOT NULL, at TEXT NOT NULL, account TEXT NOT NULL) STRICT",
], [
  // Every part keeps its own steps, and says here which tables are its own. The base backs them up, erases them and moves them along, also when the part is broken or gone.
  "CREATE TABLE part_steps (part TEXT NOT NULL, step INTEGER NOT NULL, at TEXT NOT NULL, PRIMARY KEY (part, step)) STRICT",
  "CREATE TABLE part_tables (name TEXT PRIMARY KEY, part TEXT NOT NULL, place INTEGER NOT NULL, people TEXT NOT NULL, leave_out TEXT NOT NULL) STRICT",
]];

// Brings a database up to date. Each step happens whole, or not at all. Running it again changes nothing.
export async function prepare(db: Database, upTo = STEPS.length): Promise<number> {
  await db.batch([{ sql: "CREATE TABLE IF NOT EXISTS steps (step INTEGER PRIMARY KEY, at TEXT NOT NULL) STRICT" }]);
  const now = async () => (await db.all<{ step: number | null }>("SELECT MAX(step) AS step FROM steps"))[0]?.step ?? 0, done = await now();
  if (done > STEPS.length) throw new Error("This database was made by a newer version of PACT. Update PACT first. Nothing was changed.");
  for (let i = done, turns = 0; i < upTo; ) {
    // Two programs can bring one database up to date at the same moment. One of them does the step. The other waits, and goes on from there.
    try { await db.batch([...STEPS[i]!.map((sql): Statement => ({ sql })), { sql: "INSERT INTO steps (step, at) VALUES (?, ?)", values: [i + 1, new Date().toISOString()] }]); i++; }
    catch (e) { const there = await now(); if (there <= i && ++turns > 3) throw e; await new Promise(r => setTimeout(r, turns * 50)); i = Math.max(i, there); }
  }
  return Math.max(done, upTo);
}

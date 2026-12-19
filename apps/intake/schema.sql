-- Intake database. Answers only; no network addresses are stored with them.
CREATE TABLE IF NOT EXISTS drafts (client TEXT NOT NULL, round TEXT NOT NULL, data TEXT NOT NULL, updated TEXT NOT NULL, sent TEXT, PRIMARY KEY (client, round));
CREATE TABLE IF NOT EXISTS sends (id INTEGER PRIMARY KEY AUTOINCREMENT, client TEXT NOT NULL, round TEXT NOT NULL, kit_version INTEGER NOT NULL, data TEXT NOT NULL, added TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL);

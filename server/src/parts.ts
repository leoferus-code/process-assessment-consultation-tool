// Starts the parts of PACT on the server, keeps each behind its own safety net, and looks after their tables.
// The base works without any of them. One that fails to start is left out whole.
import { startAbouts, startParts, TooSlow, Unfit, WHY, within } from "../../engine/src/load.ts";
import type { BrokenPart, Inside } from "../../engine/src/load.ts";
import { handOver, partOn } from "../../engine/src/index.ts";
import type { Parts, Template } from "../../engine/src/index.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import { SERVERS } from "../../parts/list.server.ts";
import type { Database, Statement } from "./ports.ts";
import { NotConnected } from "./ports.ts";
import { Changed, MADE_HERE, NeedsTwoSteps, NotForYou, NotSignedIn, PartBroken, Refused, tableStart } from "./part.ts";
import type { Action, Base, Door, Give, PartFiles, PartOpened, PartServer, Tables, Wait } from "./part.ts";

export const allParts: PartFiles = { about: ABOUTS, server: SERVERS };
export interface Patience { start: number; run: number; most: number; ask?: number } // in milliseconds
export const PATIENCE: Patience = { start: 5000, run: 20_000, most: 90_000, ask: 3000 };

// ---------- The safety net ----------
// A part may say no in PACT's own words. Everything else it throws is a fault, and only that request fails.
const OURS = [Refused, Changed, NotForYou, NotSignedIn, NeedsTwoSteps, NotConnected];
export const alone: Inside = (_, work) => work();
// "slow" hears about work that was too late, and may still finish.
export async function guarded<T>(part: string, what: string, limit: number, work: () => T | Promise<T>, inside: Inside = alone, slow?: (late: Promise<T>) => void): Promise<T> {
  const going = Promise.resolve().then(() => inside(part, work));
  try { return await within(limit, () => going); } catch (e) {
    if (OURS.some(x => e instanceof x) || e instanceof PartBroken) throw e;
    console.error(`Part "${part}", ${what}:`, e instanceof Error ? e.stack : e); // for the person who runs the copy
    if (e instanceof TooSlow) slow?.(going);
    throw new PartBroken(e instanceof TooSlow);
  }
}
const limitOf = (p: Patience, seconds: number | undefined) => (typeof seconds === "number" && seconds > 0 ? Math.min(seconds * 1000, p.most) : p.run);

// ---------- Tables ----------
const NAME = /^[a-z][a-z0-9_]*$/;
interface Kept { part: string; name: string; people: string[]; leaveOut: string[] }
// The tables of every part this database ever had, also when the part is gone. So a backup, an erase or a move never forgets one.
export async function partTables(db: Database): Promise<Kept[]> {
  return (await db.all<{ part: string; name: string; people: string; leave_out: string }>("SELECT t.part, t.name, t.people, t.leave_out FROM part_tables t JOIN sqlite_master s ON s.type = 'table' AND s.name = t.name WHERE EXISTS (SELECT 1 FROM pragma_table_info(t.name) c WHERE c.name = 'project') ORDER BY t.part, t.place")).filter(t => NAME.test(t.name)).map(t => ({ part: t.part, name: t.name, people: (JSON.parse(t.people) as string[]).filter(c => NAME.test(c)), leaveOut: JSON.parse(t.leave_out) }));
}
// Steps only make, change or drop tables and indexes. What they say isn't read any further: afterwards, the base looks at what really stands in the database.
const STEP = /^\s*(CREATE TABLE|CREATE INDEX|CREATE UNIQUE INDEX|ALTER TABLE|DROP TABLE|DROP INDEX|DROP TRIGGER)\s/i;
interface Thing { type: string; name: string; tbl_name: string; sql: string | null }
const things = async (db: Database) => JSON.stringify((await db.all<Thing>("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY name")).map(x => [x.type, x.name, x.tbl_name, x.sql]));
// Nothing can be saved for a project that is gone, also not by work that was too slow. A line about the whole copy has an empty project.
const lives = (t: string): string[] => (["INSERT", "UPDATE OF project"] as const).map((when, n) => `CREATE TRIGGER ${t}_lives_${n} BEFORE ${when} ON ${t} WHEN NEW.project <> '' AND NOT EXISTS (SELECT 1 FROM projects WHERE id = NEW.project) BEGIN SELECT RAISE(ABORT, 'This project is gone'); END`);
// What must be true of a part's tables, so that the base can back them up, bring them back, erase them and move a person, whatever happens to the part.
// "before": everything that stood in the database. All of it that isn't this part's own must stand there still, letter by letter, and nothing else may be new.
function rulesFor(own: Tables["own"], before: string): { must: string; statement: Statement }[] {
  const list = Object.keys(own), names = JSON.stringify(list), columns = (of: "people" | "leaveOut") => JSON.stringify(Object.entries(own).flatMap(([t, o]) => (o[of] ?? []).filter(c => c !== "*").map(c => [t, c]))), triggers = JSON.stringify([...MADE_HERE, ...list.flatMap(lives)]);
  const none = (must: string, sql: string, ...values: string[]) => ({ must, statement: { sql: `INSERT INTO still_true (ok) SELECT NOT EXISTS (${sql})`, values } });
  const here = "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE tbl_name NOT IN (SELECT value FROM json_each(?))", was = "SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?) WHERE json_extract(value, '$[2]') NOT IN (SELECT value FROM json_each(?))";
  return [
    none('AUTOINCREMENT can\'t be used, not even as a word in a comment. "INTEGER PRIMARY KEY" numbers the lines without it.', "SELECT 1 FROM sqlite_master WHERE type = 'table' AND tbl_name IN (SELECT value FROM json_each(?)) AND sql LIKE '%AUTOINCREMENT%'", names),
    none('The steps may only touch the part\'s own tables, and every table must be on the list "own".', `SELECT 1 FROM (${here} EXCEPT ${was})`, names, before, names),
    none("The steps may only touch the part's own tables.", `SELECT 1 FROM (${was} EXCEPT ${here})`, before, names, names),
    none('Every table on the list "own" must be there.', "SELECT 1 FROM json_each(?) o WHERE NOT EXISTS (SELECT 1 FROM sqlite_master s WHERE s.type = 'table' AND s.name = o.value)", names),
    none("Triggers are only made with onlyGrows() and stays().", "SELECT 1 FROM sqlite_master WHERE tbl_name IN (SELECT value FROM json_each(?)) AND (type NOT IN ('table', 'index', 'trigger') OR (type = 'trigger' AND sql NOT IN (SELECT value FROM json_each(?))))", names, triggers),
    none('Every table needs a column "project TEXT NOT NULL".', "SELECT 1 FROM json_each(?) o WHERE NOT EXISTS (SELECT 1 FROM pragma_table_xinfo(o.value) c WHERE c.name = 'project' AND UPPER(c.type) = 'TEXT' AND c.\"notnull\" = 1)", names),
    none("Every column must be TEXT, INTEGER or REAL, and can't be worked out by the database.", "SELECT 1 FROM json_each(?) o JOIN pragma_table_xinfo(o.value) c WHERE UPPER(c.type) NOT IN ('TEXT', 'INTEGER', 'INT', 'REAL') OR c.hidden <> 0", names),
    none('Every column under "people" must be there.', "SELECT 1 FROM json_each(?) x WHERE NOT EXISTS (SELECT 1 FROM pragma_table_xinfo(json_extract(x.value, '$[0]')) c WHERE c.name = json_extract(x.value, '$[1]'))", columns("people")),
    none('Every column under "leaveOut" must be there, and be allowed to stay empty.', "SELECT 1 FROM json_each(?) x WHERE NOT EXISTS (SELECT 1 FROM pragma_table_xinfo(json_extract(x.value, '$[0]')) c WHERE c.name = json_extract(x.value, '$[1]') AND c.pk = 0 AND (c.\"notnull\" = 0 OR c.dflt_value IS NOT NULL))", columns("leaveOut")),
    none('A table with a column under "leaveOut" can\'t have a CHECK. The word "check" can\'t stand in it at all, also not in a name or a comment.', "SELECT 1 FROM json_each(?) x JOIN sqlite_master s ON s.type = 'table' AND s.name = json_extract(x.value, '$[0]') WHERE s.sql LIKE '%CHECK%'", columns("leaveOut")),
    none('A table may only point at "projects", or at a table of the part that comes before it in "own".', "SELECT 1 FROM json_each(?) o JOIN pragma_foreign_key_list(o.value) f WHERE f.\"table\" <> 'projects' AND NOT EXISTS (SELECT 1 FROM json_each(?) b WHERE b.value = f.\"table\" AND b.key < o.key)", names, names),
    ...list.map(t => ({ must: `The table "${t}" can't be WITHOUT ROWID.`, statement: { sql: `INSERT INTO still_true (ok) SELECT COUNT(rowid) >= 0 FROM ${t}` } })),
  ];
}
async function readyTables(db: Database, id: string, { steps, own }: Tables): Promise<void> {
  const start = tableStart(id), names = Object.keys(own ?? {}), line = (v: unknown): v is string[] => v === undefined || (Array.isArray(v) && v.every(c => typeof c === "string" && (c === "*" || NAME.test(c))));
  if (!Array.isArray(steps) || !steps.every(Array.isArray) || !names.every(n => NAME.test(n) && n.startsWith(start)) || !Object.values(own).every(t => line(t.people) && line(t.leaveOut)) || steps.flat().some(sql => typeof sql !== "string" || !(STEP.test(sql) || MADE_HERE.has(sql)))) { console.error(`Part "${id}": table names start with "${start}". A step makes, changes or drops a table or an index, or comes from onlyGrows() or stays().`); throw new Unfit(WHY.tables); }
  const rows = names.map((n, place) => ({ name: n, place, people: JSON.stringify(own[n]!.people ?? []), leave_out: JSON.stringify(own[n]!.leaveOut ?? []) }));
  const list: Statement[] = [...names.flatMap(t => lives(t).map((sql): Statement => ({ sql: sql.replace("CREATE TRIGGER", "CREATE TRIGGER IF NOT EXISTS") }))), ...rows.map(r => ({ sql: "INSERT INTO part_tables (name, part, place, people, leave_out) VALUES (?, ?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET place = excluded.place, people = excluded.people, leave_out = excluded.leave_out", values: [r.name, id, r.place, r.people, r.leave_out] }))];
  const done = async () => (await db.all<{ step: number | null }>("SELECT MAX(step) AS step FROM part_steps WHERE part = ?", [id]))[0]?.step ?? 0;
  for (let turn = 0; ; turn++) {
    const at = await done(); if (at > steps.length) throw new Unfit(WHY.newer);
    if (at === steps.length) { const saved = (await db.all<(typeof rows)[number]>("SELECT name, place, people, leave_out FROM part_tables WHERE part = ? ORDER BY place", [id])).filter(s => names.includes(s.name)).map(s => ({ name: s.name, place: s.place, people: s.people, leave_out: s.leave_out })), kept = (await db.all("SELECT 1 FROM sqlite_master WHERE type = 'trigger' AND name IN (SELECT value || '_lives_1' FROM json_each(?))", [JSON.stringify(names)])).length; if (JSON.stringify(saved) === JSON.stringify(rows) && kept === names.length) return; }
    // The tables, the list and the rules in one go. If one rule isn't kept, nothing of it is saved, and what the base knew before still counts.
    const before = await things(db), rules = rulesFor(own, before), clean: Statement = { sql: "DELETE FROM still_true" }, make: Statement[] = [...steps.slice(at).flatMap((step, n) => [...step.map((sql): Statement => ({ sql })), { sql: "INSERT INTO part_steps (part, step, at) VALUES (?, ?, ?)", values: [id, at + n + 1, new Date().toISOString()] }]), ...list];
    try { await db.batch([...make, ...rules.flatMap(r => [r.statement, clean])]); return; } catch (e) {
      // Several copies of the program can start at once. Only one makes the tables, and the others look again. A real fault stays the same every time.
      if (turn < 6 && ((await things(db)) !== before || (await done()) !== at || (!/still_true/.test(String(e)) && turn < 2))) { await new Promise(r => setTimeout(r, turn * 40 + Math.random() * 40)); continue; }
      let said = 0; for (const r of rules) { const why = String(await db.batch([...make, r.statement, { sql: "INSERT INTO no_such_table VALUES (1)" }]).catch(String)); if (!/no_such_table/.test(why) && !(said && !/still_true/.test(why))) { said++; console.error(`Part "${id}": ${/still_true/.test(why) ? r.must : why}`); } }
      throw new Unfit(WHY.tables);
    }
  }
}

// ---------- Starting ----------
export interface OpenPart { id: string; actions: Record<string, Action>; gives: Record<string, { evenOff: boolean; give: Give }>; doors: Door[] }
const DOORS = ["GET", "POST", "DELETE", "OPTIONS"], isGroup = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
function soundOpen(id: string, o: PartOpened): OpenPart {
  const { actions = {}, gives = {}, doors = [] } = isGroup(o) ? o : ({} as PartOpened);
  if (!isGroup(o) || !isGroup(actions) || !isGroup(gives) || !Array.isArray(doors)) throw new Unfit(WHY.shape);
  if (Object.values(actions).some(a => !isGroup(a) || typeof a.who !== "string" || !isGroup(a.input) || typeof a.check !== "function" || typeof a.run !== "function") || Object.values(gives).some(g => typeof g !== "function" && !(isGroup(g) && typeof g.give === "function"))) throw new Unfit(WHY.shape);
  if (doors.some(d => !isGroup(d) || !DOORS.includes(d.method) || typeof d.open !== "function" || typeof d.path !== "string" || !(d.path === `/${id}` || d.path.startsWith(`/${id}/`) || d.path.startsWith("/.well-known/")) || d.path.slice(0, -1).includes("*"))) throw new Unfit(WHY.shape);
  return { id, actions, gives: Object.fromEntries(Object.entries(gives).map(([k, g]) => [k, typeof g === "function" ? { evenOff: false, give: g } : { evenOff: g.evenOff === true, give: g.give }])), doors };
}
export interface Lost { id: string; knows: string[] } // a part that was left out, and what it would have known
export async function openParts(files: PartFiles, db: Database, baseFor: (id: string) => Base, taken: string[], patience: Patience = PATIENCE, inside: Inside = alone) {
  const tell = (id: string, e: unknown) => console.error(`Part "${id}" was left out:`, e instanceof Unfit ? e.message : e instanceof Error ? e.stack : e);
  const abouts = await startAbouts(files.about, patience.start, tell, inside, [...new Set(taken.map(a => a.split(".")[0]!))]), parts: Parts = { ...abouts.parts }, broken: BrokenPart[] = [...abouts.broken], open: OpenPart[] = [], lost: Lost[] = [];
  const known = Object.fromEntries(Object.entries(files.server).filter(([id]) => Object.hasOwn(parts, id)));
  // Tables are made for one part after another, so each can be compared with what stood there before it.
  let turn: Promise<unknown> = Promise.resolve(); const inTurn = <T>(work: () => Promise<T>): Promise<T> => { const mine = turn.then(work); turn = mine.catch(() => {}); return mine; };
  const started = await startParts(known, patience.start, async (id, file: PartServer) => {
    if (!isGroup(file) || typeof file.open !== "function") throw new Unfit(WHY.shape);
    if (file.tables) try { await inTurn(() => readyTables(db, id, file.tables!)); } catch (e) { if (e instanceof Unfit) throw e; tell(id, e); throw new Unfit(WHY.tables); }
    return soundOpen(id, await file.open(baseFor(id)));
  }, tell, inside);
  const leave = (id: string, why: string) => { lost.push({ id, knows: parts[id]?.knows ?? [] }); broken.push({ id, name: parts[id]?.name ?? null, why }); delete parts[id]; };
  for (const b of started.broken) leave(b.id, b.why);
  // Every action has a name that is the part's own. Doors at "/.well-known/" go to the one that was here first.
  const doors = new Set<string>(), mine = (id: string, a: string) => abouts.owner.get(a.split(".")[0]!) === id || abouts.owner.get(a) === id;
  for (const id of Object.keys(files.about).filter(x => Object.hasOwn(started.ready, x))) {
    const p = started.ready[id]!, unsaid = Object.keys(p.actions).find(a => !mine(id, a) || taken.includes(a)), clash = p.doors.map(d => `${d.method} ${d.path}`).find(d => doors.has(d)), why = unsaid ? WHY.unsaid(unsaid) : clash ? WHY.clash(clash) : null;
    if (why) { tell(id, new Unfit(why)); leave(id, why); continue; }
    p.doors.forEach(d => doors.add(`${d.method} ${d.path}`)); open.push(p);
  }
  open.sort((a, b) => parts[a.id]!.order - parts[b.id]!.order || (a.id < b.id ? -1 : 1));
  return { parts, broken: broken.sort((a, b) => (a.id < b.id ? -1 : 1)), open, lost };
}

export function askParts(open: () => OpenPart[], parts: () => Parts, kitOf: (input: Record<string, any>) => Promise<Template | null>, own: Record<string, Give>, patience: Patience, inside: Inside = alone, lost: () => Lost[] = () => []) {
  // A question that a part didn't answer in time, three times in a row for one project, isn't asked there again for half a minute. Other questions, other projects and other parts notice nothing.
  const hung = new Map<string, { times: number; until: number }>();
  // What another part answers can be missing or wrong. A fault there is never the asker's problem.
  const all = async (name: string, input: Record<string, any> = {}, { seconds, late, missed }: Wait = {}, first: boolean): Promise<any[]> => {
    const about = input.project || input.collection, kit = about ? await kitOf(input) : null, there = (x: any) => x !== null && x !== undefined, limit = seconds ? Math.min(seconds * 1000, patience.most) : Math.min(patience.ask ?? 3000, patience.run / 2), given = handOver(input);
    const mine = Object.hasOwn(own, name) ? [await own[name]!(input)].filter(there) : []; if (first && mine.length) return mine;
    for (const x of lost()) if (x.knows.includes(name)) missed?.(x.id);
    // All at the same time, so parts that hang can't use up the time of the others. The answer becomes plain data first, so nothing odd in it can trouble whoever asked.
    const slow = (p: OpenPart) => { late?.(parts()[p.id]?.name ?? p.id); missed?.(p.id); }, going = open().filter(p => Object.hasOwn(p.gives, name) && (!about || (kit && (p.gives[name]!.evenOff || partOn(kit, p.id, parts()))))).map(async p => {
      const key = JSON.stringify([p.id, name, input.project ?? input.collection ?? ""]), was = hung.get(key); if (was && was.until > Date.now()) { slow(p); return null; }
      try { const x = await guarded(p.id, `asked for ${name}`, limit, async () => { const x = JSON.stringify(await p.gives[name]!.give(given)); return x === undefined ? null : JSON.parse(x); }, inside, () => { const times = (hung.get(key)?.times ?? 0) + 1; hung.set(key, { times, until: times >= 3 ? Date.now() + 30_000 : 0 }); slow(p); }); hung.delete(key); return x; } catch { missed?.(p.id); return null; }
    });
    if (!first) return [...mine, ...(await Promise.all(going)).filter(there)];
    for (const g of going) { const x = await g; if (there(x)) return [x]; }
    return [];
  };
  return { ask: async (name: string, input?: Record<string, any>, wait?: Wait) => (await all(name, input, wait, true))[0] ?? null, askAll: (name: string, input?: Record<string, any>, wait?: Wait) => all(name, input, wait, false) };
}
export { limitOf, TooSlow };

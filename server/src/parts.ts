// Starts the parts of PACT on the server, keeps each behind its own safety net, and looks after their tables.
// The base works without any of them. One that fails to start is left out whole.
import { startAbouts, startParts, TooSlow, Unfit, WHY, within } from "../../engine/src/load.ts";
import type { BrokenPart } from "../../engine/src/load.ts";
import { partOn } from "../../engine/src/index.ts";
import type { Parts, Template } from "../../engine/src/index.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import { SERVERS } from "../../parts/list.server.ts";
import type { Database, Statement } from "./ports.ts";
import { NotConnected } from "./ports.ts";
import { Changed, NeedsTwoSteps, NotForYou, NotSignedIn, PartBroken, Refused, tableStart } from "./part.ts";
import type { Action, Base, Door, Give, PartFiles, PartOpened, PartServer, Tables } from "./part.ts";

export const allParts: PartFiles = { about: ABOUTS, server: SERVERS };
export interface Patience { start: number; run: number; most: number } // in milliseconds
export const PATIENCE: Patience = { start: 5000, run: 20_000, most: 90_000 };

// ---------- The safety net ----------
// A part may say no in PACT's own words. Everything else it throws is a fault, and only that request fails.
const OURS = [Refused, Changed, NotForYou, NotSignedIn, NeedsTwoSteps, NotConnected];
export async function guarded<T>(part: string, what: string, limit: number, work: () => T | Promise<T>): Promise<T> {
  try { return await within(limit, work); } catch (e) {
    if (OURS.some(x => e instanceof x) || e instanceof PartBroken) throw e;
    console.error(`Part "${part}", ${what}:`, e instanceof Error ? e.stack : e); // for the person who runs the copy
    throw new PartBroken();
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
const ABOUT_TABLE = /^\s*(?:CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX|TRIGGER)|ALTER\s+TABLE|DROP\s+(?:TABLE|INDEX|TRIGGER)|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?["`[]?([A-Za-z0-9_]+)/i;
async function readyTables(db: Database, id: string, { steps, own }: Tables): Promise<void> {
  const start = tableStart(id), names = Object.keys(own), ours = (n: string) => NAME.test(n) && n.startsWith(start);
  if (!Array.isArray(steps) || !names.every(ours) || Object.values(own).some(t => (t.people ?? []).some(c => !NAME.test(c))) || steps.flat().some(sql => !ours(ABOUT_TABLE.exec(sql)?.[1] ?? "") || /WITHOUT\s+ROWID/i.test(sql))) throw new Unfit(WHY.shape);
  const rows = names.map((n, place) => ({ name: n, place, people: JSON.stringify(own[n]!.people ?? []), leave_out: JSON.stringify(own[n]!.leaveOut ?? []) })), list = (): Statement[] => rows.map(r => ({ sql: "INSERT INTO part_tables (name, part, place, people, leave_out) VALUES (?, ?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET place = excluded.place, people = excluded.people, leave_out = excluded.leave_out", values: [r.name, id, r.place, r.people, r.leave_out] }));
  const done = async () => (await db.all<{ step: number | null }>("SELECT MAX(step) AS step FROM part_steps WHERE part = ?", [id]))[0]?.step ?? 0;
  let at = await done(), turns = 0;
  if (at > steps.length) throw new Unfit(WHY.newer);
  while (at < steps.length) {
    // Several copies of the program can start at once. Only one makes the tables, and the others look again.
    try { await db.batch([...steps[at]!.map((sql): Statement => ({ sql })), { sql: "INSERT INTO part_steps (part, step, at) VALUES (?, ?, ?)", values: [id, at + 1, new Date().toISOString()] }, ...list()]); at++; }
    catch (e) { if (++turns > 5) throw e; await new Promise(r => setTimeout(r, turns * 40 + Math.random() * 40)); const now = await done(); if (now === at && turns > 2) throw e; at = now; }
  }
  const saved = await db.all<{ name: string; place: number; people: string; leave_out: string }>("SELECT name, place, people, leave_out FROM part_tables WHERE part = ? ORDER BY place", [id]);
  if (JSON.stringify(rows) !== JSON.stringify(saved.filter(s => names.includes(s.name)).map(s => ({ name: s.name, place: s.place, people: s.people, leave_out: s.leave_out })))) await db.batch(list());
  // The base must be able to back up, erase and move every line. So every table is on the list, and says which project a line belongs to.
  const there = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN (SELECT name FROM part_tables WHERE part <> ?)", [id])).map(t => t.name).filter(n => n.startsWith(start));
  const columns = await Promise.all(names.map(async n => ({ n, all: await db.all<{ name: string; type: string; needed: number; fallback: string | null }>(`SELECT name, type, "notnull" AS needed, dflt_value AS fallback FROM pragma_table_info('${n}')`) })));
  for (const { n, all } of columns) {
    const has = (c: string) => all.find(x => x.name === c), project = has("project"), { people = [], leaveOut = [] } = own[n]!;
    if (project?.type !== "TEXT" || !project.needed || people.some(c => !has(c)) || leaveOut.some(c => c !== "*" && (!has(c) || (has(c)!.needed && has(c)!.fallback === null)))) { console.error(`Part "${id}": the table "${n}" needs a column "project TEXT NOT NULL", and every column that is left out of a backup must be allowed to stay empty.`); throw new Unfit(WHY.tables); }
  }
  const missed = there.filter(n => !names.includes(n));
  if (missed.length) { console.error(`Part "${id}": these tables aren't on its list "own": ${missed.join(", ")}`); throw new Unfit(WHY.tables); }
}

// ---------- Starting ----------
export interface OpenPart { id: string; actions: Record<string, Action>; gives: Record<string, Give>; doors: Door[] }
const DOORS = ["GET", "POST", "DELETE", "OPTIONS"], isGroup = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
function soundOpen(id: string, o: PartOpened): OpenPart {
  const { actions = {}, gives = {}, doors = [] } = isGroup(o) ? o : ({} as PartOpened);
  if (!isGroup(o) || !isGroup(actions) || !isGroup(gives) || !Array.isArray(doors)) throw new Unfit(WHY.shape);
  if (Object.values(actions).some(a => !isGroup(a) || typeof a.who !== "string" || !isGroup(a.input) || typeof a.check !== "function" || typeof a.run !== "function") || Object.values(gives).some(g => typeof g !== "function")) throw new Unfit(WHY.shape);
  if (doors.some(d => !isGroup(d) || !DOORS.includes(d.method) || typeof d.open !== "function" || typeof d.path !== "string" || !(d.path === `/${id}` || d.path.startsWith(`/${id}/`) || d.path.startsWith("/.well-known/")) || d.path.slice(0, -1).includes("*"))) throw new Unfit(WHY.shape);
  return { id, actions, gives, doors };
}
export async function openParts(files: PartFiles, db: Database, baseFor: (id: string) => Base, taken: string[], patience: Patience = PATIENCE) {
  const tell = (id: string, e: unknown) => console.error(`Part "${id}" was left out:`, e instanceof Unfit ? e.message : e instanceof Error ? e.stack : e);
  const abouts = await startAbouts(files.about, patience.start, tell), parts: Parts = { ...abouts.parts }, broken: BrokenPart[] = [...abouts.broken], open: OpenPart[] = [];
  const known = Object.fromEntries(Object.entries(files.server).filter(([id]) => Object.hasOwn(parts, id)));
  const started = await startParts(known, patience.start, async (id, file: PartServer) => {
    if (!isGroup(file) || typeof file.open !== "function") throw new Unfit(WHY.shape);
    if (file.tables) try { await readyTables(db, id, file.tables); } catch (e) { if (e instanceof Unfit) throw e; tell(id, e); throw new Unfit(WHY.tables); }
    return soundOpen(id, await file.open(baseFor(id)));
  }, tell);
  const leave = (id: string, why: string) => { broken.push({ id, name: parts[id]?.name ?? null, why }); delete parts[id]; };
  for (const b of started.broken) leave(b.id, b.why);
  // Always in the same order. When two want the same name, the first one keeps it.
  const actions = new Set(taken), doors = new Set<string>();
  for (const id of Object.keys(started.ready).sort()) {
    const p = started.ready[id]!, clash = Object.keys(p.actions).find(a => actions.has(a)) ?? p.doors.map(d => `${d.method} ${d.path}`).find(d => doors.has(d));
    if (clash) { tell(id, new Unfit(WHY.clash(clash))); leave(id, WHY.clash(clash)); continue; }
    Object.keys(p.actions).forEach(a => actions.add(a)); p.doors.forEach(d => doors.add(`${d.method} ${d.path}`)); open.push(p);
  }
  open.sort((a, b) => parts[a.id]!.order - parts[b.id]!.order || (a.id < b.id ? -1 : 1));
  return { parts, broken: broken.sort((a, b) => (a.id < b.id ? -1 : 1)), open };
}

export function askParts(open: () => OpenPart[], parts: () => Parts, kitOf: (input: Record<string, any>) => Promise<Template | null>, own: Record<string, Give>, patience: Patience) {
  // What another part answers can be missing or wrong. A fault there is never the asker's problem.
  const all = async (name: string, input: Record<string, any> = {}, first: boolean): Promise<any[]> => {
    const about = input.project || input.collection, kit = about ? await kitOf(input) : null, there = (x: any) => x !== null && x !== undefined;
    const givers = open().filter(p => Object.hasOwn(p.gives, name) && (!about || (kit && partOn(kit, p.id, parts()))));
    // The answer becomes plain data first. So nothing odd in it can trouble whoever asked.
    // Half the time a request may take, so whoever asks can still go on without the answer.
    const one = async (p: OpenPart) => { try { return await guarded(p.id, `asked for ${name}`, patience.run / 2, async () => { const x = JSON.stringify(await p.gives[name]!(input)); return x === undefined ? null : JSON.parse(x); }); } catch { return null; } };
    const mine = Object.hasOwn(own, name) ? [await own[name]!(input)].filter(there) : [];
    if (!first) return [...mine, ...(await Promise.all(givers.map(one))).filter(there)];
    if (mine.length) return mine;
    for (const p of givers) { const x = await one(p); if (there(x)) return [x]; }
    return [];
  };
  return { ask: async (name: string, input?: Record<string, any>) => (await all(name, input, true))[0] ?? null, askAll: (name: string, input?: Record<string, any>) => all(name, input, false) };
}
export { limitOf, TooSlow };

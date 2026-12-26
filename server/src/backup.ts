// A full copy of one project, to restore it or to move it to another place.
// The file is sealed. Inside are single answers, which even an owner may not see one by one. So only a PACT copy with the same backup key can open it.
import { checkTemplate } from "../../engine/src/index.ts";
import type { Database, Statement, Value } from "./ports.ts";
import { partTables } from "./parts.ts";
import { STEPS } from "./tables.ts";

const HEAD = "PACT-BACKUP-1", IN_ROUNDS = "collection IN (SELECT id FROM collections WHERE project = ?1)", IN_FORMS = `form IN (SELECT id FROM forms WHERE ${IN_ROUNDS})`;
// In the order they are put back. Left out on purpose: invitations, form links, private links and form keys, because each of them opens something.
const TABLES: [table: string, where: string, leaveOut?: string[]][] = [
  ["projects", "id = ?1"], ["versions", "project = ?1"], ["collections", "project = ?1"], ["forms", IN_ROUNDS, ["key", "moving", "moving_ends"]], ["answers", IN_FORMS], ["earlier", IN_FORMS], ["requests", IN_FORMS],
  ["reports", "project = ?1"], ["notes", "project = ?1"], ["history", `about IN (SELECT id FROM notes WHERE project = ?1) OR about IN (SELECT id FROM requests WHERE ${IN_FORMS})`],
  ["themes", IN_ROUNDS], ["snapshots", "project = ?1"], ["people", "project = ?1"], ["members", "project = ?1"], ["workings", "project = ?1"], ["seats", IN_ROUNDS], ["log", "project = ?1"],
];
type Row = Record<string, Value>;
interface Inside { engine: string; steps: number; made: string; project: string; tables: Record<string, Row[]>; parts?: PartRows[] }
// The lines of one part, with how many steps its tables had. "leftOut" is how many tables were left out on purpose.
interface PartRows { part: string; steps: number; tables: Record<string, Row[]> }

// Filled up by a random amount and then to whole blocks, so the size of the file doesn't tell what somebody answered.
const BLOCK = 262_144;
const fillUp = (text: string) => { const bytes = new TextEncoder().encode(text), out = new Uint8Array(Math.ceil((bytes.length + 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % BLOCK)) / BLOCK) * BLOCK).fill(32); out.set(bytes); return out; };
const keyFrom = async (key: string) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`PACT backup ${key}`)), "AES-GCM", false, ["encrypt", "decrypt"]);
const toText = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const toBytes = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));

const partCounts = (list: PartRows[] = []) => Object.fromEntries(list.flatMap(p => Object.entries(p.tables).map(([t, rows]) => [t, rows.length])));
export const countsOf = (inside: Pick<Inside, "tables" | "parts">) => ({ ...Object.fromEntries(TABLES.map(([t]) => [t, inside.tables[t]?.length ?? 0])), ...partCounts(inside.parts) });
// A text column can hold bytes, if a part puts them there. JSON can't, so they travel as letters.
const bytes = (v: unknown): Value => { const b = v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : Array.isArray(v) ? Uint8Array.from(v as number[]) : null; return b ? ({ bytes: Array.from(b, x => x.toString(16).padStart(2, "0")).join("") } as unknown as Value) : (v as Value); };
async function readParts(db: Database, project: string): Promise<PartRows[]> {
  const out = new Map<string, PartRows>();
  for (const { part, name, leaveOut } of await partTables(db)) {
    if (leaveOut.includes("*")) continue;
    if (!out.has(part)) out.set(part, { part, steps: (await db.all<{ step: number | null }>("SELECT MAX(step) AS step FROM part_steps WHERE part = ?", [part]))[0]?.step ?? 0, tables: {} });
    out.get(part)!.tables[name] = (await db.all<Row>(`SELECT * FROM ${name} WHERE project = ? ORDER BY rowid`, [project])).map(r => Object.fromEntries(Object.entries(r).filter(([k]) => !leaveOut.includes(k)).map(([k, v]) => [k, bytes(v)])));
  }
  return [...out.values()].filter(p => Object.values(p.tables).some(rows => rows.length));
}
// Information from parts that this copy doesn't have, or has only in an older version. It can't be brought back here, and nobody should find that out later.
export async function partsWithoutPlace(db: Database, inside: Inside): Promise<{ part: string; lines: number }[]> {
  const here = await partTables(db), steps = new Map((await db.all<{ part: string; step: number }>("SELECT part, MAX(step) AS step FROM part_steps GROUP BY part")).map(s => [s.part, s.step]));
  return (inside.parts ?? []).filter(p => (steps.get(p.part) ?? 0) < p.steps || !Object.keys(p.tables).every(t => here.some(h => h.part === p.part && h.name === t))).map(p => ({ part: p.part, lines: Object.values(p.tables).reduce((n, rows) => n + rows.length, 0) }));
}
async function readProject(db: Database, project: string): Promise<Record<string, Row[]>> {
  const out: Record<string, Row[]> = {};
  for (const [table, where, leaveOut = []] of TABLES) out[table] = (await db.all<Row>(`SELECT * FROM ${table} WHERE ${where} ORDER BY rowid`, [project])).map(r => Object.fromEntries(Object.entries(r).filter(([k]) => !leaveOut.includes(k))));
  return out;
}
export async function makeBackup(db: Database, project: string, key: string, engine: string, made: string): Promise<{ file: string; counts: Record<string, number> }> {
  const inside: Inside = { engine, steps: STEPS.length, made, project, tables: await readProject(db, project), parts: await readParts(db, project) }, iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(HEAD) }, await keyFrom(key), fillUp(JSON.stringify(inside))));
  return { file: `${HEAD}.${toText(iv)}.${toText(sealed)}`, counts: countsOf(inside) };
}
export async function openBackup(file: string, key: string): Promise<Inside> {
  const [head, iv, sealed] = file.trim().split("."), wrong = () => new Error("PACT can't open this backup. It may be damaged, or made by a copy with another backup key.");
  if (head !== HEAD || !iv || !sealed) throw wrong();
  let inside: Inside;
  try { inside = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBytes(iv), additionalData: new TextEncoder().encode(HEAD) }, await keyFrom(key), toBytes(sealed)))); } catch { throw wrong(); }
  if (inside.steps > STEPS.length) throw new Error("This backup was made by a newer version of PACT. Update this copy first.");
  return inside;
}
// Puts everything back in one step, or nothing at all.
export async function restore(db: Database, inside: Inside): Promise<Record<string, number>> {
  if ((await db.all("SELECT 1 FROM projects WHERE id = ?", [inside.project])).length) throw new Error("This project is still here. Erase it first, or restore into another copy.");
  for (const v of inside.tables.versions || []) if (checkTemplate(JSON.parse(v.body as string)).length) throw new Error("This backup holds a template this version of PACT can't read.");
  const list: Statement[] = [], nowhere = new Set((await partsWithoutPlace(db, inside)).map(p => p.part)), kept = (inside.parts ?? []).filter(p => !nowhere.has(p.part)), order = (await partTables(db)).map(t => t.name);
  const every: [string, Row[]][] = [...TABLES.map(([t]): [string, Row[]] => [t, inside.tables[t] || []]), ...kept.flatMap(p => Object.entries(p.tables)).sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))];
  for (const [table, rows] of every) {
    const names = new Set((await db.all<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`)).map(c => c.name)), columns = Object.keys(rows[0] || {});
    if (columns.some(c => !names.has(c))) throw new Error("This backup doesn't fit this version of PACT.");
    // Many rows travel as one value, because a cloud database limits how many values one command may hold.
    let some: string[] = [], size = 0;
    const flush = () => { if (some.length) list.push({ sql: `INSERT INTO ${table} (${columns.join(", ")}) SELECT ${columns.map((_, n) => `CASE json_type(value, '$[${n}]') WHEN 'object' THEN unhex(json_extract(value, '$[${n}].bytes')) ELSE json_extract(value, '$[${n}]') END`).join(", ")} FROM json_each(?) ORDER BY key`, values: [`[${some.join(",")}]`] }); some = []; size = 0; };
    for (const r of rows) { const line = JSON.stringify(columns.map(c => r[c] ?? null)); if (some.length && size + line.length > 400_000) flush(); some.push(line); size += line.length; }
    flush();
  }
  // An open round that shows groups may since have gone on elsewhere. Two versions of it could be compared, so this one stops here.
  const several = (inside.tables.versions || []).filter(v => JSON.parse(v.body as string).collection?.severalObservers?.allowed === true).map(v => v.version);
  list.push({ sql: "UPDATE collections SET stopped = ? WHERE project = ? AND released IS NULL AND EXISTS (SELECT 1 FROM forms f WHERE f.collection = collections.id AND f.state <> 'draft' AND (f.perspective IS NULL OR collections.version IN (SELECT value FROM json_each(?))))", values: [inside.made, inside.project, JSON.stringify(several)] });
  // Somebody may have been removed since. So nobody has any rights until an owner gives them again.
  list.push({ sql: "UPDATE members SET owner = 0, role = NULL, allowed = '[]', reach = '[]' WHERE project = ?", values: [inside.project] });
  await db.batch(list);
  return countsOf({ ...inside, parts: kept });
}
// Takes away everything about one project. Only a line without details stays in the log.
export async function eraseProject(db: Database, project: string): Promise<Statement[]> {
  const one = (sql: string): Statement => ({ sql: sql.replaceAll("?1", "(SELECT project FROM erasing)") });
  return [{ sql: "INSERT INTO erasing (project) VALUES (?)", values: [project] }, ...(await partTables(db)).reverse().map(t => one(`DELETE FROM ${t.name} WHERE project = ?1`)), one(`DELETE FROM links WHERE ${IN_ROUNDS}`), one(`DELETE FROM passes WHERE ${IN_ROUNDS}`), one("DELETE FROM invitations WHERE project = ?1"), one("DELETE FROM workings WHERE project = ?1"),
    ...["log", "seats", "members", "people", "snapshots", "themes", "history", "notes", "reports", "requests", "earlier", "answers", "forms", "collections", "versions", "projects"].map(t => one(`DELETE FROM ${t} WHERE ${TABLES.find(([x]) => x === t)![1]}`)), { sql: "DELETE FROM erasing" }];
}

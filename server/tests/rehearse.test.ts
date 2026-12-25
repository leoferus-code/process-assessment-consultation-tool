// Every part that saves something goes through the hardest day of its tables: a line in each of them, a backup, an erase, and everything back letter by letter. Also a person who gets a new account.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { partTables } from "../src/parts.ts";
import { keeper, open, shifts } from "./door.ts";
import { withDiary } from "./parts.ts";

const tables = await Promise.all(Object.entries(withDiary.server).map(async ([id, load]) => [id, ((await load()).default as { tables?: object }).tables !== undefined] as const));
for (const [id] of tables.filter(([, has]) => has)) test(`"${id}": a line in every table, backed up, erased and brought back`, async () => {
  const db = sqliteDatabase(":memory:"); try {
    const site = await open(db, db.raw, undefined, { files: withDiary }), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Rehearsal", template: shifts() }, owner), { project: other } = await site.ok("project.create", { name: "Neighbor", template: shifts() }, owner), own = (await partTables(db)).filter(t => t.part === id); assert(own.length > 0);
    // Made-up values that fit each column. A column that points at another table of the part gets the line that is there already.
    for (const p of [project, other]) for (const t of own) {
      const columns = await db.all<{ name: string; type: string; needed: number; pk: number }>(`SELECT name, type, "notnull" AS needed, pk FROM pragma_table_info('${t.name}')`), points = await db.all<{ from: string; table: string; to: string }>(`SELECT "from", "table", "to" FROM pragma_foreign_key_list('${t.name}')`), values: (string | number)[] = [];
      for (const c of columns) { const f = points.find(x => x.from === c.name); values.push(c.name === "project" ? p : f ? (await db.all<Record<string, string>>(`SELECT ${f.to ?? "id"} AS v FROM ${f.table} WHERE project = ?`, [p]))[0]!.v! : t.people.includes(c.name) ? "ann" : /^(INTEGER|INT)$/i.test(c.type) ? 1 : /^REAL$/i.test(c.type) ? 0.5 : `${c.name} "of" ${p}, é 1`); }
      await db.batch([{ sql: `INSERT INTO ${t.name} (${columns.map(c => c.name).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`, values }]);
    }
    const look = async (of: string) => Object.fromEntries(await Promise.all(own.map(async t => [t.name, t.leaveOut.includes("*") ? "left out" : (await db.all<Record<string, unknown>>(`SELECT * FROM ${t.name} WHERE project = ?`, [of])).map(r => ({ ...r, ...Object.fromEntries(t.leaveOut.map(c => [c, null])) }))]))), mine = await look(project), theirs = await look(other);
    assert(Object.values(mine).every(x => x === "left out" || (x as unknown[]).length === 1)); const { file } = await site.ok("backup.make", { project }, owner); await site.ok("project.erase", { project, typeTheName: "Rehearsal" }, owner);
    for (const t of own) assert.deepEqual(await db.all(`SELECT 1 FROM ${t.name} WHERE project = ?`, [project]), [], `${t.name} is empty after the erase`); assert.deepEqual(await look(other), theirs, "The neighbor doesn't notice");
    await site.ok("backup.restore", { file }, owner); assert.deepEqual(await look(project), mine);
    // Ann gets an account. What the part saved about her goes along.
    await db.batch([{ sql: "INSERT INTO people (project, id, name, email, role) VALUES (?, 'ann', 'Ann', NULL, 'hand') ON CONFLICT DO NOTHING", values: [project] }]); const { key } = await site.ok("member.invite", { project, email: "ann@example.com", role: "hand", person: "ann" }, owner); await site.ok("invitation.accept", { key, name: "Ann", password: "only-for-these-tests" });
    for (const t of own) for (const c of t.people) assert.deepEqual(await db.all(`SELECT 1 FROM ${t.name} WHERE project = ? AND ${c} = 'ann'`, [project]), [], `${t.name}.${c} goes along to the new account`);
  } finally { db.close(); }
});

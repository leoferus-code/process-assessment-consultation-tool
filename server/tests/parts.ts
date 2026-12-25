// The contract between the base and its parts, on both hosts. An example part that uses all of it stands in tests/example, outside the program.
import assert from "node:assert/strict";
import type { Database } from "../src/ports.ts";
import type { PartFiles } from "../src/part.ts";
import { allParts } from "../src/parts.ts";
import { accountOf, crewSite, join, keeper, open } from "./door.ts";

const text = { schema: "pact-template/0.3", id: "talk", version: "1.0.0", items: [{ id: "q", text: "Q?", type: "text" }], organization: { roles: [{ id: "poet", label: "Poet" }, { id: "guest", label: "Guest" }] }, privacy: { access: [{ role: "poet", may: ["fill-form", "diary:write", "diary:own"] }, { role: "guest", may: ["fill-form", "diary:own"] }] } };
export const withDiary: PartFiles = { about: { ...allParts.about, diary: () => import("./example/diary/about.ts") }, server: { ...allParts.server, diary: () => import("./example/diary/server.ts") } };
const KEY = "only-for-these-tests-backup-key-0123456789";

export const cases: Record<string, (db: Database, raw: unknown) => Promise<void>> = {
  "A new part brings its own tables, permissions, settings, secrets and door, and changes nothing else": async (db, raw) => {
    const site = await open(db, raw, KEY, { files: withDiary }), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Poems", template: text }, owner), poet = await join(site, owner, project, "poet", { role: "poet", reach: "all" }), guest = await join(site, owner, project, "guest", { role: "guest" }, false);
    const { link } = await site.ok("diary.write", { project, line: "First line" }, poet); await site.ok("diary.write", { project, line: "From the owner" }, owner);
    // Its permissions count like the base's own. "own" ones don't reach the owner, and need no second step.
    assert.deepEqual([(await site.send("diary.read", { project }, guest)).status, (await site.send("diary.mine", { project }, owner)).status, await site.ok("diary.mine", { project }, guest), (await site.ok("diary.read", { project }, poet)).answers], [404, 404, [], null]);
    assert.deepEqual((await site.ok("project.read", { project }, guest)).may, ["fill-form", "diary:own"]); assert((await site.ok("log.read", { project }, owner)).some((l: { what: string }) => l.what === "Wrote in the diary"));
    // The door: no cookie comes out, nothing is kept, and it follows the switch.
    const go = (path: string, init: RequestInit = {}) => site.door(new Request(path.startsWith("http") ? path : `https://pact.example.com${path}`, init)), r = await go(link); assert.deepEqual([r.status, await r.text(), r.headers.get("set-cookie"), r.headers.get("cache-control"), r.headers.get("x-content-type-options")], [200, "First line", null, "no-store", "nosniff"]);
    assert.deepEqual([(await go("/diary/nope")).status, (await go("/diary/who", { method: "DELETE" })).status, (await go("/diaryx")).status, (await go("/diary/who", { method: "POST", body: "x".repeat(1_000_001) })).status], [404, 405, 404, 413]);
    assert.deepEqual(await (await go("/diary/who", { method: "POST", body: "hello", headers: { cookie: poet } })).json(), { who: "poet@example.com", said: "hello" });
    await site.ok("parts.switch", { project, part: "diary", on: false }, owner); assert.equal((await go(link)).status, 404); assert.match((await site.send("diary.read", { project }, owner)).body.error, /can't find|switched off/); await site.ok("parts.switch", { project, part: "diary", on: true }, owner); assert.equal((await go(link)).status, 200);
    // Settings are checked by the part, and a secret opens only for the part that closed it, for the same purpose.
    const t = await site.ok("template.read", { project }, owner); assert.match((await site.send("template.publish", { project, template: { ...t, version: "2.0.0", modules: [{ id: "diary", settings: { longest: "x" } }] } }, owner)).body.error, /Say how long/);
    assert.equal((await site.send("diary.keep", { secret: "TOP-SECRET" }, poet)).status, 404); await site.ok("diary.keep", { secret: "TOP-SECRET" }, owner); const s = await site.ok("diary.show", {}, owner); assert.deepEqual([s.secret, s.other, s.sealed.includes("TOP"), JSON.stringify(await db.all("SELECT * FROM diary_keys")).includes("TOP")], ["TOP-SECRET", "stays shut", false, false]);
  },
  "What a part saved goes along in a backup, an erase and a move, also when the part is gone": async (db, raw) => {
    const site = await open(db, raw, KEY, { files: withDiary }), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Poems", template: text }, owner), { project: other } = await site.ok("project.create", { name: "Other", template: text }, owner), poet = await join(site, owner, project, "poet", { role: "poet" }), old = await accountOf(site, poet);
    const { link } = await site.ok("diary.write", { project, line: "First line" }, poet); await site.ok("diary.write", { project: other, line: "Stays" }, owner);
    // The same place, now without the part.
    const count = async () => (await db.all<{ project: string }>("SELECT project FROM diary_lines ORDER BY rowid")).map(r => r.project);
    const gone = await site.again({}), back = await gone.ok("backup.make", { project }, owner); assert.equal(back.counts.diary_lines, 1); assert.equal(back.counts.diary_keys, undefined);
    assert.equal((await gone.send("diary.read", { project }, owner)).status, 404); assert.equal((await gone.ok("project.read", { project }, poet)).may.includes("diary:write"), false);
    await gone.ok("project.erase", { project, typeTheName: "Poems" }, owner); assert.deepEqual(await count(), [other]);
    // The tables are still here, so everything comes back, without the key of the link.
    const restored = await gone.ok("backup.restore", { file: back.file }, owner); assert.deepEqual([restored.counts, restored.without], [back.counts, []]); assert.deepEqual(await count(), [other, project]); assert.equal((await site.door(new Request(link))).status, 404);
    // The poet's account is gone. A new one gets what the old one wrote.
    for (const table of ["session", "account", "twoFactor", "user"]) await db.batch([{ sql: `DELETE FROM "${table}" WHERE ${table === "user" ? "id" : '"userId"'} = ?`, values: [old] }]);
    const { key } = await gone.ok("member.invite", { project, email: "poet@example.com", role: "poet" }, owner); await gone.ok("invitation.accept", { key, name: "Poet", password: "only-for-these-tests" }); const again = await gone.enter("poet@example.com"); assert.deepEqual((await site.ok("diary.mine", { project }, again)).map((l: { line: string }) => l.line), ["First line"]);
    await assert.rejects(db.batch([{ sql: "UPDATE diary_lines SET line = 'x'" }]), /can not be changed/); await assert.rejects(db.batch([{ sql: "DELETE FROM diary_lines" }]), /can not be changed/);
    // A copy that never had the part says what it can't bring back, before and after.
    await gone.ok("project.erase", { project, typeTheName: "Poems" }, owner); await db.batch([{ sql: "INSERT INTO erasing (project) VALUES ('x')" }, { sql: "DROP TABLE diary_lines" }, { sql: "DELETE FROM part_steps WHERE part = 'diary'" }, { sql: "DELETE FROM part_tables WHERE part = 'diary'" }, { sql: "DELETE FROM erasing" }]);
    assert.deepEqual((await gone.ok("backup.look", { file: back.file }, owner)).without, [{ part: "diary", lines: 1, name: "diary" }]); assert.match((await gone.send("backup.restore", { file: back.file }, owner)).body.error, /doesn't have: diary \(1 line\)/); assert.deepEqual((await gone.ok("backup.restore", { file: back.file, leaveBehind: true }, owner)).without.length, 1); assert.equal((await gone.ok("template.read", { project }, owner)).id, "talk");
  },
  "Tables that the base couldn't look after keep the part out, and nothing else": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), about = (id: string) => async () => ({ default: { id, name: id, needs: "x", shows: "x", may: [], parts: [], order: 1, has: () => true } });
    const tries: Record<string, object> = {
      "no-project": { steps: [["CREATE TABLE no_project_a (id TEXT)"]], own: { no_project_a: {} } }, "not-listed": { steps: [["CREATE TABLE not_listed_a (project TEXT NOT NULL)", "CREATE TABLE not_listed_b (project TEXT NOT NULL)"]], own: { not_listed_a: {} } }, "others": { steps: [["DROP TABLE forms"]], own: {} }, "wrong-name": { steps: [["CREATE TABLE something (project TEXT NOT NULL)"]], own: { something: {} } },
      "needed": { steps: [["CREATE TABLE needed_a (project TEXT NOT NULL, key TEXT NOT NULL)"]], own: { needed_a: { leaveOut: ["key"] } } }, "broken-sql": { steps: [["CREATE TABLE broken_sql_a (project TEXT NOT NULL,,)"]], own: { broken_sql_a: {} } }, "no-rows": { steps: [["CREATE TABLE no_rows_a (project TEXT NOT NULL PRIMARY KEY) WITHOUT ROWID"]], own: { no_rows_a: {} } }, "fine": { steps: [["CREATE TABLE fine_a (project TEXT NOT NULL)"]], own: { fine_a: {} } } };
    const files = { about: Object.fromEntries(Object.keys(tries).map(id => [id, about(id)])), server: Object.fromEntries(Object.entries(tries).map(([id, tables]) => [id, async () => ({ default: { tables, open: () => ({}) } })])) }, log = console.error; console.error = () => {};
    try { const a = (await (await site.again({ files })).ok("copy.about", {}, owner)); assert.deepEqual([a.broken.map((b: { id: string }) => b.id), a.parts.map((p: { id: string }) => p.id)], [Object.keys(tries).filter(t => t !== "fine").sort(), ["fine"]]); } finally { console.error = log; }
    assert.equal((await db.all("SELECT 1 FROM sqlite_master WHERE name = 'forms'")).length, 1); const { project } = await site.ok("project.create", { name: "P", template: text }, owner); await site.ok("project.erase", { project, typeTheName: "P" }, owner);
  },
  "The base reports a broken part to the owner and the keeper, and to nobody else": async (db, raw) => {
    const w = await crewSite(db, raw), log = console.error; console.error = () => {};
    try { const s = await w.site.again({ files: { about: allParts.about, server: { ...allParts.server, themes: async () => { throw new Error("SECRET"); } } } }); assert.deepEqual((await s.ok("project.read", { project: w.project }, w.owner)).broken, [{ id: "themes", name: "Themes", why: "It couldn't start." }]); assert.equal((await s.ok("copy.about", {}, w.owner)).broken.length, 1); for (const c of [w.climber, w.lead, w.chief]) assert(!/"broken"|couldn't start/.test(JSON.stringify([await s.ok("project.read", { project: w.project }, c), await s.ok("copy.about", {}, c)]))); assert.equal((await s.send("themes.read", { collection: "x" }, w.lead)).status, 503); } finally { console.error = log; }
  },
};

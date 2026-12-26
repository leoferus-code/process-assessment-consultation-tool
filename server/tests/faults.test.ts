// What a part forgets, such as an "await" or a timer, must not stop the program. A fault of the base still does, so it is seen. And two programs that update one database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { sqliteDatabase } from "../src/database-sqlite.ts";
import { prepare, STEPS } from "../src/tables.ts";
import { openDoor } from "../src/web.ts";
import { claim } from "./outside.ts";
import { plus, withDiary } from "./parts.ts";

const folder = mkdtempSync(join(tmpdir(), "pact-faults-")), freePort = () => new Promise<number>(done => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address() as { port: number }; s.close(() => done(port)); }); });
after(() => rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
async function run(how: string) {
  const port = await freePort(), child = spawn(process.execPath, [fileURLToPath(new URL("fault.ts", import.meta.url)), how, join(folder, `${how}.db`), String(port)]); let said = "", ended: number | null = null; const gone = new Promise<void>(done => child.on("exit", code => { ended = code ?? -1; done(); }));
  await new Promise<void>((ready, fail) => { child.stdout.on("data", d => { said += d; if (said.includes("ready")) ready(); }); child.stderr.on("data", d => { said += d; }); child.on("exit", () => fail(new Error(said))); });
  const go = (path: string, init: RequestInit = {}) => fetch(`http://127.0.0.1:${port}${path}`, init), ask = async (name: string, input: object, cookie = "") => { const r = await go(`/api/${name}`, { method: "POST", headers: { origin: `http://localhost:${port}`, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(input) }); return { status: r.status, body: await r.json() as any, cookie: r.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") }; };
  return { go, ask, gone, said: () => said, ended: () => ended, stop: async () => { child.kill(); await gone; } };
}
for (const how of ["start", "door"]) test(`A forgotten await or a timer in a part, ${how === "start" ? "from its start" : "from a door"}: PACT goes on, and says which part`, async () => {
  const p = await run(how); try {
    if (how === "door") assert.equal(await (await p.go("/oops/go")).text(), "fine"); await new Promise(r => setTimeout(r, 700)); assert.equal(p.ended(), null, p.said()); assert.match(p.said(), /Part "oops", outside any request/);
    assert.equal((await p.ask("copy.claim", claim)).status, 200); const { cookie } = await p.ask("auth/sign-in/email", { email: claim.email, password: claim.password }), about = await p.ask("copy.about", {}, cookie); assert.equal(about.status, 200); assert(about.body.broken.some((b: { id: string; why: string }) => b.id === "oops" && /still on/.test(b.why)));
  } finally { await p.stop(); }
});
test("A fault of the base itself isn't hidden: the program stops and says why", async () => { const p = await run("base"); await p.gone; assert.equal(p.ended(), 1); assert.match(p.said(), /the base itself/); });
test("Several programs bring one database up to date at the same moment, with a new part: all of them start", async () => {
  const file = join(folder, "many.db"), one = sqliteDatabase(file); await prepare(one, STEPS.length - 1); const many = [one, ...Array.from({ length: 3 }, () => sqliteDatabase(file))];
  try { assert.deepEqual(await Promise.all(many.map(db => prepare(db))), many.map(() => STEPS.length)); await Promise.all(many.map(database => openDoor({ connectors: { database }, address: "https://pact.example.com", setupKey: "", files: withDiary }))); assert.deepEqual((await one.all<{ part: string }>("SELECT part FROM part_steps WHERE part = 'diary'")).map(x => x.part), ["diary", "diary"]); } finally { many.forEach(db => db.close()); }
});
// Here and not in parts.ts, because on Cloudflare several of those tests share one console at the same moment.
test("A part whose tables are refused gets a plain reason in the console", async () => {
  const heard: string[] = [], was = console.error, db = sqliteDatabase(":memory:"), T = (sql: string, leaveOut: string[] = []) => ({ tables: { steps: [[sql]], own: { odd_a: { leaveOut } } }, open: () => ({}) }), none = { about: {}, server: {} }; console.error = (...x: unknown[]) => { heard.push(x.join(" ")); };
  try { await prepare(db); for (const [server, why] of [[T("CREATE TABLE odd_a (id INTEGER PRIMARY KEY AUTOINCREMENT, project TEXT NOT NULL)"), /AUTOINCREMENT can't be used/], [T("CREATE TABLE odd_a (project TEXT NOT NULL, s TEXT /* check later */)", ["s"]), /The word "check" can't stand in it/], [T("CREATE TABLE odd_a (project TEXT NOT NULL, p BLOB)"), /must be TEXT, INTEGER or REAL/]] as const) { heard.length = 0; await openDoor({ connectors: { database: db }, address: "https://pact.example.com", setupKey: "", files: plus("odd", server, {}, none) }); assert.match(heard.find(x => x.startsWith('Part "odd":')) ?? "", why); } } finally { console.error = was; db.close(); }
});

// Step 13: separate copies from one engine. Two copies are made and started as two programs. Neither can see the other.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { claim, outside, secret } from "./outside.ts";

const folder = mkdtempSync(join(tmpdir(), "pact-copies-")), tool = fileURLToPath(new URL("../../tools/make-copy.mjs", import.meta.url));
// Two made-up subjects, kept outside the repository, the way a client's own kit would be.
const kitFor = (id: string) => { const at = join(folder, `kit-${id}`); mkdirSync(at); writeFileSync(join(at, "template.json"), JSON.stringify({ schema: "pact-template/0.3", id, version: "1.0.0", identity: { name: `Project ${id}` }, items: [{ id: "q", text: `About ${id}?`, type: "text" }] })); return at; };
const make = (name: string, host: string, ...kits: string[]) => new Promise<{ ok: boolean; said: string }>(done => execFile(process.execPath, [tool, join(folder, name), host, ...kits], { cwd: folder }, (error, out, err) => done({ ok: !error, said: out + err })));
const freePort = () => new Promise<number>(done => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address() as { port: number }; s.close(() => done(port)); }); });
const running: ChildProcess[] = [];
async function run(name: string, setupKey = claim.setupKey, own = secret) {
  const port = await freePort(), address = `http://localhost:${port}`, child = spawn(process.execPath, [join(folder, name, "start.mjs")], { env: { ...process.env, PACT_ADDRESS: address, PACT_SECRET: own, PACT_SETUP_KEY: setupKey, PACT_BACKUP_KEY: `backup-${name}-0123456789-0123456789`, PACT_DATA: join(folder, `data-${name}`), PACT_PORT: String(port) } });
  running.push(child);
  let said = ""; await new Promise<void>((done, fail) => { const hear = (d: Buffer) => { said += d; if (said.includes("PACT is running")) done(); }; child.stdout!.on("data", hear); child.stderr!.on("data", d => { said += d; }); child.on("exit", () => fail(new Error(said))); });
  const ask = async (path: string, body: unknown = {}, cookie = "") => { const r = await fetch(`http://127.0.0.1:${port}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() as any, cookie: r.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") }; };
  return { ask, said: () => said, child };
}
before(async () => { const garden = kitFor("garden"), choir = kitFor("choir"); for (const [name, host, kit] of [["one", "node", garden], ["two", "node", choir], ["cloud", "cloudflare", garden]] as const) { const r = await make(name, host, kit); assert(r.ok, r.said); } });
after(async () => { await Promise.all(running.map(c => new Promise<void>(done => { if (c.exitCode !== null || c.signalCode) return done(); c.on("exit", () => done()); c.kill(); }))); rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });

test("A copy says which engine and templates it has, and holds no key and nothing from this computer", () => {
  for (const [name, id] of [["one", "garden"], ["two", "choir"]] as const) {
    const at = (f: string) => readFileSync(join(folder, name, f), "utf8"), record = JSON.parse(at("copy.json")); assert.deepEqual([record.host, record.templates], ["node", [{ id, version: "1.0.0" }]]); assert.match(record.engine, /^\d+\.\d+\.\d+$/);
    assert.deepEqual(readdirSync(join(folder, name)).sort(), ["LICENSE", "NOTICE", "README.md", "copy.json", "pact.mjs", "start.mjs", "templates.json"]);
    // tools/without.mjs borrows the libraries of another folder, and their address ends up in the program there.
    if (!process.env.PACT_THROWAWAY) for (const f of readdirSync(join(folder, name))) { const text = at(f); assert(!text.includes(folder) && !text.includes(folder.replaceAll("\\", "\\\\")) && !text.includes(secret) && !/worktrees|\/\/ \.\.\/|[A-Z]:[\\/]+Users/i.test(text), f); }
  }
  assert(!readFileSync(join(folder, "one", "templates.json"), "utf8").includes("choir"));
});
test("Two copies side by side: an account, a sign-in and a project in one mean nothing in the other", async () => {
  const one = await run("one"), two = await run("two"); // the same secret and setup key on purpose, which is the worst case
  assert.equal((await one.ask("copy.claim", claim)).status, 200); const inOne = await one.ask("auth/sign-in/email", { email: claim.email, password: claim.password });
  assert.deepEqual([(await one.ask("me", {}, inOne.cookie)).status, (await two.ask("me", {}, inOne.cookie)).status, (await two.ask("auth/sign-in/email", { email: claim.email, password: claim.password })).status], [200, 401, 401]);
  assert.equal((await two.ask("copy.claim", { ...claim, email: "two@example.com" })).status, 200); const inTwo = await two.ask("auth/sign-in/email", { email: "two@example.com", password: claim.password }); assert.equal((await one.ask("me", {}, inTwo.cookie)).status, 401);
  const about = await Promise.all([one.ask("copy.about", {}, inOne.cookie), two.ask("copy.about", {}, inTwo.cookie)]); assert.deepEqual(about.map(a => [a.body.templates.map((t: { id: string }) => t.id), a.body.modified]), [[["garden"], false], [["choir"], false]]);
  assert(existsSync(join(folder, "data-one", "pact.db")) && existsSync(join(folder, "data-two", "pact.db")));
});
test("A copy whose program was changed by hand says so", async () => {
  assert((await make("changed", "node", join(folder, "kit-choir"))).ok); const file = join(folder, "changed", "pact.mjs"); writeFileSync(file, readFileSync(file, "utf8") + "\n// changed\n");
  const { said } = await run("changed"); assert.match(said(), /changed by hand/);
});
test("The Cloudflare copy runs in Cloudflare's local runtime, and names no real account", async () => {
  const at = (f: string) => readFileSync(join(folder, "cloud", f), "utf8"), address = "https://copy.example.com"; assert.match(at("wrangler.toml"), /name = "CHOOSE-A-NAME"/);
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: at("pact.mjs"), compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat"], d1Databases: ["DB"], bindings: { PACT_ADDRESS: address, PACT_SECRET: secret, PACT_SETUP_KEY: claim.setupKey } }));
  try { await outside((path, body, headers = {}) => mf.dispatchFetch(`${address}/api/${path}`, { method: "POST", headers: { origin: address, "content-type": "application/json", "cf-connecting-ip": "9.9.9.9", ...headers }, body: JSON.stringify(body) })); } finally { await mf.dispose(); }
});
test("Making a copy never overwrites a folder, and refuses a broken template", async () => {
  assert.match((await make("one", "node", join(folder, "kit-garden"))).said, /already has something in it/);
  const bad = kitFor("bad"); writeFileSync(join(bad, "template.json"), JSON.stringify({ schema: "pact-template/0.3", id: "bad", version: "1.0.0", items: [{ id: "q" }] })); const r = await make("bad", "node", bad); assert(!r.ok); assert.match(r.said, /"text" is missing in question q/); assert(!existsSync(join(folder, "bad", "pact.mjs")));
});

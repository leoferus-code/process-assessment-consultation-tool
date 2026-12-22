// Tests a copy of PACT that is really online, with made-up people and answers only.
//   node tools/test-online.mjs <the copy's folder> <kit folder> [another kit folder]
// The copy's folder also holds test-keys.json, which never goes in git. It refuses any address without the word "sandbox".
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compare, questionsFor } from "../engine/src/index.ts";
import { fillIn } from "../engine/tests/anything.ts";

const [copy, ...kits] = process.argv.slice(2), keysFile = join(copy, "test-keys.json"), keys = JSON.parse(readFileSync(keysFile, "utf8"));
const ADDRESS = /^PACT_ADDRESS = "(.+)"$/m.exec(readFileSync(join(copy, "wrangler.toml"), "utf8"))[1];
if (!/^https:\/\/[^/]*sandbox[^/]*$/.test(ADDRESS)) { console.error("This test only runs on an address with the word sandbox in it."); process.exit(1); }
const run = Date.now().toString(36), PASSWORD = keys.testPassword, times = {}, trouble = [], wait = ms => new Promise(r => setTimeout(r, ms));

async function send(path, input = {}, cookie = "", more = {}, method = "POST") {
  const from = performance.now();
  const r = await fetch(`${ADDRESS}/api/${path}`, { method, headers: { origin: ADDRESS, "content-type": "application/json", ...(cookie ? { cookie } : {}), ...more }, ...(method === "GET" ? {} : { body: typeof input === "string" ? input : JSON.stringify(input) }) });
  const text = await r.text(); (times[path] ??= []).push(Math.round(performance.now() - from));
  let body = null; try { body = JSON.parse(text); } catch { /* not PACT's own answer */ }
  if (r.status >= 500 || body === null) trouble.push(`${path}: ${r.status} ${/error code: \d+/i.exec(text)?.[0] ?? text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").slice(0, 160)}`);
  return { status: r.status, body, headers: r.headers, cookie: r.headers.getSetCookie().filter(c => !/=;/.test(c)).map(c => c.split(";")[0]).join("; ") };
}
const ok = async (path, input, cookie) => { const r = await send(path, input, cookie); assert.equal(r.status, 200, `${path}: ${r.status} ${JSON.stringify(r.body)?.slice(0, 300)}`); return r.body; };
// The site allows five sign-ins a minute from one place, and five codes. This test stays under that, until it tests the limit.
const paced = {}; async function pace(what) { const t = (paced[what] ??= []); if (t.length >= 4) await wait(Math.max(0, t.at(-4) + 63_000 - Date.now())); t.push(Date.now()); }
async function phoneCode(uri) {
  const bits = [...new URL(uri).searchParams.get("secret").replace(/=+$/, "")].map(c => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join(""), key = Uint8Array.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)));
  const step = new DataView(new ArrayBuffer(8)); step.setBigUint64(0, BigInt(Math.floor(Date.now() / 30000)));
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), step.buffer)), at = mac[19] & 15;
  return String((((mac[at] & 127) << 24) | (mac[at + 1] << 16) | (mac[at + 2] << 8) | mac[at + 3]) % 1e6).padStart(6, "0");
}
const enter = async email => { await pace("password"); let r = await send("auth/sign-in/email", { email, password: PASSWORD }); if (r.status === 429) { await wait(63_000); r = await send("auth/sign-in/email", { email, password: PASSWORD }); } assert.equal(r.status, 200, `sign-in: ${r.status} ${JSON.stringify(r.body)}`); return r; };
const code = async (uri, cookie) => { await pace("code"); const r = await send("auth/two-factor/verify-totp", { code: await phoneCode(uri) }, cookie); assert.equal(r.status, 200, `code: ${JSON.stringify(r.body)}`); return r.cookie || cookie; };
const twoSteps = async cookie => { const { totpURI } = await ok("auth/two-factor/enable", { password: PASSWORD }, cookie); return { uri: totpURI, cookie: await code(totpURI, cookie) }; };

let passed = 0, failed = 0;
const step = async (name, work) => { const from = Date.now(); try { const more = await work(); passed++; console.log(`ok    ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)${more ? `: ${more}` : ""}`); } catch (e) { failed++; console.log(`FAIL  ${name}: ${e.message}`); } };

let owner = "";
await step("A stranger gets nothing", async () => {
  assert.equal((await send("me")).status, 401);
  assert.deepEqual([(await send("me", {}, "", { origin: "https://evil.example" })).status, (await send("me", {}, "", {}, "GET")).status, (await send("me", "{")).status, (await send("nothing.here")).status], [403, 403, 400, 404]);
  for (const path of ["auth/sign-up/email", "auth/request-password-reset", "auth/get-session"]) assert.equal((await send(path, { email: "a@example.com", name: "A", password: PASSWORD })).status, 404, path);
  assert.equal((await fetch(ADDRESS)).status, 404);
});
await step("The keeper's account, with two-step sign-in", async () => {
  const me = { setupKey: keys.PACT_SETUP_KEY, email: "keeper@example.com", name: "Keeper", password: PASSWORD };
  if (!keys.keeperCode) {
    assert.equal((await send("copy.claim", { ...me, setupKey: "wrong" })).status, 404); await ok("copy.claim", me);
    const first = (await enter(me.email)).cookie; assert.equal((await send("project.create", { name: "x", template: {} }, first)).body?.twoStep, true, "nothing before two-step");
    const on = await twoSteps(first); owner = on.cookie; keys.keeperCode = on.uri; writeFileSync(keysFile, JSON.stringify(keys, null, 2));
  } else { const half = await enter(me.email); assert.equal((await send("me", {}, half.cookie)).status, 401); owner = await code(keys.keeperCode, half.cookie); }
  assert.equal((await send("copy.claim", { ...me, email: "second@example.com" })).status, 404, "the setup key works once");
  assert.equal((await ok("me", {}, owner)).twoStep, true);
});
if (!owner) { console.log("Stopped: without the keeper nothing else can be tested."); }
else for (const folder of kits) {
  const kit = JSON.parse(readFileSync(join(folder, "template.json"), "utf8")), name = kit.identity.name, sides = kit.organization?.perspectives ?? [], least = kit.privacy?.minGroup ?? 5;
  await step(name, async () => {
    const template = await ok("copy.template", { name }, owner); assert.deepEqual(template, kit, "the copy holds the same template");
    const title = `Made up ${run}`, { project } = await ok("project.create", { name: title, template }, owner);
    if (sides.length) {
      const people = [];
      for (const [n, side] of sides.entries()) {
        const email = `side${n}-${run}@example.com`, { key } = await ok("member.invite", { project, email, role: side.role, reach: "all" }, owner);
        await ok("invitation.accept", { key, name: `Side ${n}`, password: PASSWORD }); const { cookie } = await enter(email);
        people.push({ side, cookie, account: (await ok("member.list", { project }, owner)).find(m => m.email === email).account });
      }
      const { collection } = await ok("collection.open", { project, label: "Round 1" }, owner), submissions = [];
      for (const p of people) await ok("seat.give", { collection, perspective: p.side.id, account: p.account }, owner);
      for (const [n, p] of people.entries()) {
        const answers = fillIn(kit, 40 + n, questionsFor(kit, {}), 0), { form } = await ok("seat.begin", { collection, perspective: p.side.id }, p.cookie), { revision } = await ok("form.save", { form, revision: 1, answers, notes: Object.fromEntries(Object.keys(answers).map(id => [id, `Made-up note ${n}`])) }, p.cookie);
        await ok("form.send", { form, revision }, p.cookie); submissions.push({ perspective: p.side.id, state: "submitted", answers });
        assert.notEqual((await send("form.read", { form }, people[1 - n].cookie)).status, 200, "one side can't open the other side's form");
      }
      const own = people.find(p => p.side.id === kit.comparison.direction.value), before = await send("comparison.read", { collection }, own.cookie); assert(before.body?.status === "not released" || before.status === 404, "nothing before release");
      await ok("collection.release", { collection }, owner);
      const online = await ok("comparison.read", { collection }, own.cookie), here = JSON.parse(JSON.stringify(compare(kit, { id: collection, submissions }))); assert.deepEqual(online.ranked, here.ranked); assert(online.ranked.length);
      const { file } = await (async () => { const b = await ok("backup.make", { project }, owner); return typeof b === "string" ? { file: b } : b; })();
      assert.equal((await send("project.erase", { project, typeTheName: "wrong" }, owner)).status, 422); await ok("project.erase", { project, typeTheName: title }, owner);
      assert.equal((await send("comparison.read", { collection }, owner)).status, 404, "gone after erasing"); await ok("backup.restore", { file }, owner);
      assert.deepEqual((await ok("comparison.read", { collection }, owner)).ranked, here.ranked); assert.equal((await send("comparison.read", { collection }, own.cookie)).status, 404, "nobody else gets in after a restore");
      return `${online.ranked.length} compared answers equal the engine's, and again after backup, erase and restore`;
    }
    const role = kit.organization?.roles?.[0]?.id, texts = kit.items.filter(i => i.type === "text").map(i => i.id), out = [];
    for (const people of [least - 1, least]) {
      const { collection } = await ok("collection.open", { project, label: `${people} people` }, owner), { key: link } = await ok("link.make", { collection, ...(role ? { role } : {}) }, owner);
      await Promise.all(Array.from({ length: people }, async (_, n) => {
        const { key } = await ok("form.begin", { link, ...(kit.stages?.length ? { stage: kit.stages[0].id } : {}) }), read = await ok("form.read", { key }), answers = fillIn(kit, 70 + n, questionsFor(kit, kit.stages?.length ? { stage: kit.stages[0].id } : {}), 0); assert(read);
        for (const id of texts) answers[id] = `MADE-UP-${n}`;
        const { revision } = await ok("form.save", { key, revision: 1, answers }); await ok("form.send", { key, revision }); assert.notEqual((await send("form.save", { key, revision, answers })).status, 200, "a sent form is closed");
      }));
      if (texts.length) assert(!/MADE-UP/.test(JSON.stringify((await send("comments.read", { collection }, owner)).body)), "no comments while the round is open");
      await ok("collection.release", { collection }, owner);
      const seen = JSON.stringify((await send("comments.read", { collection }, owner)).body); if (texts.length) { assert.equal(/MADE-UP/.test(seen), people >= least, `${people} people: ${seen.slice(0, 200)}`); out.push(`${people} people: comments ${people >= least ? "shown" : "hidden"}`); }
      for (const what of ["teams.read", "totals.read"]) { const r = await send(what, what === "teams.read" ? { collection } : { project }, owner); assert(r.status < 500, what); assert(!/MADE-UP/.test(JSON.stringify(r.body))); }
    }
    return out.join(", ") || `${least - 1} and ${least} forms sent, totals read`;
  });
}
if (owner) {
  await step("Two pieces of work at the same moment", async () => {
    const all = await Promise.all(Array.from({ length: 20 }, () => send("me", {}, owner))); assert(all.every(r => r.status === 200), all.map(r => r.status).join(" "));
  });
  await step("Signing out works at once", async () => { await ok("auth/sign-out", {}, owner); assert.equal((await send("me", {}, owner)).status, 401); });
  await step("Guessing a password is stopped", async () => {
    const codes = []; for (let n = 0; n < 7; n++) codes.push((await send("auth/sign-in/email", { email: "keeper@example.com", password: `wrong-password-${n}` }, "", { "x-real-ip": `1.2.3.${n}`, "x-forwarded-for": `1.2.3.${n}` })).status);
    assert.equal(codes.at(-1), 429, codes.join(" ")); return codes.join(" ");
  });
}
console.log("\nTime for each kind of request, in thousandths of a second (count, middle, slowest):");
for (const [path, t] of Object.entries(times).sort()) { t.sort((a, b) => a - b); console.log(`  ${path}: ${t.length}, ${t[t.length >> 1]}, ${t.at(-1)}`); }
console.log(trouble.length ? `\nServer trouble:\n  ${[...new Set(trouble)].join("\n  ")}` : "\nNo server trouble.");
console.log(`\n${passed} passed, ${failed} failed.`); process.exit(failed || trouble.length ? 1 : 0);

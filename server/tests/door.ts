// Attacks on the server, the way an outsider would do it: straight requests, not through a screen.
// The same list runs on both hosts (see node.test.ts and cloudflare.ts). The subject is made up: a mountain rescue crew.
import assert from "node:assert/strict";
import type { Template } from "../../engine/src/index.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import { openPact } from "../src/actions.ts";
import type { Database } from "../src/ports.ts";
import { signIn } from "../src/sign-in.ts";
import { gone, PartGone } from "./needs.ts";
import { prepare } from "../src/tables.ts";
import { PATIENCE } from "../src/parts.ts";
import { openDoor, webTools } from "../src/web.ts";

const ADDRESS = "https://pact.example.com", SETUP = "setup-key-for-tests-only", PASSWORD = "only-for-these-tests";
const scale = { id: "s", default: true, options: ["1", "2", "3", "4"].map(v => ({ value: v, label: `Level ${v}`, points: Number(v) })) };
export const crew = (): Template => ({
  schema: "pact-template/0.3", id: "crew", version: "1.0.0", identity: { name: "Crew check" }, scales: [scale], items: [{ id: "rope", text: "Rope work", type: "rating", critical: true }, { id: "radio", text: "Radio", type: "rating" }],
  organization: { roles: [{ id: "lead", label: "Lead", givesName: true }, { id: "climber", label: "Climber", givesName: true }, { id: "chief", label: "Chief", givesName: true }, { id: "clerk", label: "Clerk", givesName: true }], perspectives: [{ id: "seen", label: "Seen", role: "lead" }, { id: "own", label: "Own", role: "climber" }] },
  privacy: { minGroup: 2, access: [{ role: "lead", may: ["fill-form", "comparisons", "coaching", "history"] }, { role: "climber", may: ["fill-form", "own-comparison", "own-coaching"] }, { role: "chief", may: ["totals"], whenAllowed: ["comparisons"] }, { role: "clerk", may: ["setup"] }] },
  comparison: { direction: { value: "own", minus: "seen" } }, collection: { release: { by: "lead", when: "manual" } },
}) as Template;
export const shifts = (more: object = {}): Template => ({
  schema: "pact-template/0.3", id: "shifts", version: "1.0.0", identity: { name: "Shift check" }, scales: [scale], sections: [{ id: "a", name: "A", weight: 100 }], items: [{ id: "x", text: "X", type: "rating", section: "a" }, { id: "y", text: "Y", type: "rating", section: "a" }, { id: "say", text: "Say", type: "text" }],
  organization: { teams: [{ id: "t", label: "T" }], roles: [{ id: "head", label: "Head", givesName: true }, { id: "hand", label: "Hand", team: "t" }] }, privacy: { minGroup: 2, access: [{ role: "head", may: ["team-reports", "totals"] }, { role: "hand", may: ["fill-form", "own-result"] }] },
  reports: [{ id: "h", type: "team-report", team: "t", roles: ["hand"], column: "Hands" }],
  rules: [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "a", from: 50 }, { band: "b", below: 50 }] }, { id: "o", kind: "select", from: { role: "head" }, explain: "Newest head." }], ...more,
}) as Template;

// For a test that needs a fresh code later: what the phone app of each person was given.
export const phones = new Map<string, string>();
type Reply = { status: number; body: any; cookie: string; headers: Headers };
export async function open(db: Database, raw: unknown, backupKey = "only-for-these-tests-backup-key-0123456789", more: Partial<Parameters<typeof openDoor>[0]> = {}) {
  await prepare(db);
  const identity = await signIn({ raw, secret: webTools.newKey(), address: ADDRESS, callerHeader: "x-caller", oneConnection: "isTransaction" in (raw as object) }), doorFor = (more: Partial<Parameters<typeof openDoor>[0]>) => openDoor({ connectors: { database: db, identity }, address: ADDRESS, setupKey: SETUP, backupKey, secret: "only-for-these-tests-secret-0123456789", library: [{ name: "Crew", template: crew() }], patience: { ...PATIENCE, start: 60_000 }, ...more }); // a busy computer may take its time to start. How long a part may really take is tested in break-parts.test.ts and parts.ts.
  const through = (door: Awaited<ReturnType<typeof doorFor>>) => {
  let caller = 0;
  const send = async (path: string, input: unknown = {}, cookie = "", more: Record<string, string> = {}, method = "POST"): Promise<Reply> => {
    const part = gone(path, input); if (part) throw new PartGone(part);
    const r = await door(new Request(`${ADDRESS}/api/${path}`, { method, headers: { origin: ADDRESS, "content-type": "application/json", "x-caller": `10.0.${caller >> 8}.${caller++ & 255}`, ...(cookie ? { cookie } : {}), ...more }, ...(method === "GET" ? {} : { body: typeof input === "string" ? input : JSON.stringify(input) }) }));
    return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.getSetCookie().filter(c => !/=;/.test(c)).map(c => c.split(";")[0]).join("; "), headers: r.headers };
  };
  const ok = async (path: string, input?: unknown, cookie?: string) => { const r = await send(path, input, cookie); assert.equal(r.status, 200, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const enter = async (email: string) => { const r = await send("auth/sign-in/email", { email, password: PASSWORD }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.cookie; };
  // Turns on two-step sign-in the way a person does, with a code from a phone app.
  const twoSteps = async (cookie: string) => {
    const { totpURI } = await ok("auth/two-factor/enable", { password: PASSWORD }, cookie), r = await send("auth/two-factor/verify-totp", { code: await phoneCode(totpURI) }, cookie);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    phones.set(r.cookie || cookie, totpURI); return { cookie: r.cookie || cookie, uri: totpURI as string };
  };
  return { send, ok, enter, twoSteps, identity, door };
  };
  // "again" is the same place and the same people, with other parts.
  return { ...through(await doorFor(more)), again: async (more: Partial<Parameters<typeof openDoor>[0]>) => through(await doorFor(more)) };
}
export async function phoneCode(uri: string, later = 0): Promise<string> {
  const secret = new URL(uri).searchParams.get("secret")!, bits = [...secret.replace(/=+$/, "")].map(c => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join(""), key = Uint8Array.from(bits.match(/.{8}/g)!.map(b => parseInt(b, 2)));
  const step = new DataView(new ArrayBuffer(8)); step.setBigUint64(0, BigInt(Math.floor(Date.now() / 30000) + later));
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), step.buffer)), at = mac[19]! & 15;
  return String((((mac[at]! & 127) << 24) | (mac[at + 1]! << 16) | (mac[at + 2]! << 8) | mac[at + 3]!) % 1e6).padStart(6, "0");
}
type Site = Awaited<ReturnType<typeof open>>;
export async function keeper(site: Site) { await site.ok("copy.claim", { setupKey: SETUP, email: "keeper@example.com", name: "Keeper", password: PASSWORD }); return (await site.twoSteps(await site.enter("keeper@example.com"))).cookie; }
export async function join(site: Site, owner: string, project: string, name: string, more: object, two = true) {
  const email = `${name}@example.com`, { key } = await site.ok("member.invite", { project, email, ...more }, owner);
  await site.ok("invitation.accept", { key, name, password: PASSWORD });
  const cookie = await site.enter(email);
  return two ? (await site.twoSteps(cookie)).cookie : cookie;
}
export const accountOf = async (site: Site, cookie: string) => (await site.identity.whoIs(new Headers({ cookie })))!.id;

// A project where everyone has a part, with one round released and one with a single form sent.
export async function crewSite(db: Database, raw: unknown, more: Partial<Parameters<typeof openDoor>[0]> = {}) {
  const site = await open(db, raw, undefined, more), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Crew", template: crew() }, owner);
  const lead = await join(site, owner, project, "lead", { role: "lead", reach: [{ by: "valley", name: "North" }] }), climber = await join(site, owner, project, "climber", { role: "climber" }, false), other = await join(site, owner, project, "other", { role: "climber" }, false);
  const farLead = await join(site, owner, project, "farlead", { role: "lead", reach: [{ by: "valley", name: "South" }] }), chief = await join(site, owner, project, "chief", { role: "chief", reach: "all" }), clerk = await join(site, owner, project, "clerk", { role: "clerk", reach: "all" });
  const { project: elsewhere } = await site.ok("project.create", { name: "Elsewhere", template: crew() }, owner), stranger = await join(site, owner, elsewhere, "stranger", { owner: true });
  const who = { lead: await accountOf(site, lead), climber: await accountOf(site, climber) };
  const round = async () => { const { collection } = await site.ok("collection.open", { project, label: "SECRET LABEL", groups: [{ by: "valley", name: "North" }] }, owner); await site.ok("seat.give", { collection, perspective: "seen", account: who.lead }, owner); await site.ok("seat.give", { collection, perspective: "own", account: who.climber }, owner); return collection as string; };
  const fill = async (cookie: string, collection: string, perspective: string, rope: string, send = true) => { const { form } = await site.ok("seat.begin", { collection, perspective }, cookie); const { revision } = await site.ok("form.save", { form, revision: 1, answers: { rope, radio: "3" }, notes: { rope: `SECRET ${perspective}` } }, cookie); if (send) await site.ok("form.send", { form, revision }, cookie); return form as string; };
  // One released round about one person, and one more person to be rated.
  const finish = async (rope: string, about: string) => { const { collection } = await site.ok("collection.open", { project, label: "L", groups: [{ by: "valley", name: "North" }] }, owner); await site.ok("seat.give", { collection, perspective: "seen", account: who.lead }, owner); await site.ok("seat.give", { collection, perspective: "own", account: await accountOf(site, about) }, owner); await fill(lead, collection, "seen", rope); await fill(about, collection, "own", "4"); await site.ok("collection.release", { collection }, lead); return collection as string; };
  const extra = (name: string) => join(site, owner, project, name, { role: "climber" }, false);
  return { finish, extra, site, owner, project, lead, farLead, climber, other, chief, clerk, stranger, who, round, fill };
}

export const cases: Record<string, (db: Database, raw: unknown) => Promise<void>> = {
  "Sign-in: nobody can sign up alone, and the setup key works once": async (db, raw) => {
    const site = await open(db, raw), person = { email: "a@example.com", name: "A", password: PASSWORD };
    for (const path of ["auth/sign-up/email", "auth/forget-password", "auth/request-password-reset", "auth/update-user", "auth/delete-user", "auth/list-sessions", "auth/sign-in/social", "auth/get-session", "auth/two-factor/send-otp"]) assert.equal((await site.send(path, person)).status, 404, path);
    assert.equal((await site.send("copy.claim", { ...person, setupKey: "wrong" })).status, 404);
    assert.equal((await site.send("copy.claim", { ...person, setupKey: SETUP, password: "short" })).status, 422);
    await site.ok("copy.claim", { ...person, setupKey: SETUP });
    assert.equal((await site.send("copy.claim", { ...person, email: "b@example.com", setupKey: SETUP })).status, 404);
  },
  "Sign-in: an owner does nothing before two-step is on, and then a password alone isn't enough": async (db, raw) => {
    const site = await open(db, raw); await site.ok("copy.claim", { setupKey: SETUP, email: "keeper@example.com", name: "K", password: PASSWORD });
    const first = await site.enter("keeper@example.com"), blocked = await site.send("project.create", { name: "X", template: crew() }, first);
    assert.deepEqual([blocked.status, blocked.body.twoStep], [403, true]);
    const { cookie, uri } = await site.twoSteps(first); await site.ok("project.create", { name: "X", template: crew() }, cookie);
    const half = await site.send("auth/sign-in/email", { email: "keeper@example.com", password: PASSWORD });
    assert.equal(half.body.twoFactorRedirect, true); assert.equal((await site.send("me", {}, half.cookie)).status, 401);
    assert.notEqual((await site.send("auth/two-factor/verify-totp", { code: "000000" }, half.cookie)).status, 200);
    const full = await site.send("auth/two-factor/verify-totp", { code: await phoneCode(uri) }, half.cookie); assert.equal((await site.send("me", {}, full.cookie)).status, 200);
    await site.ok("auth/sign-out", {}, cookie); assert.equal((await site.send("me", {}, cookie)).status, 401);
  },
  "Sign-in: guessing a password is stopped": async (db, raw) => {
    const site = await open(db, raw), codes = []; await site.ok("copy.claim", { setupKey: SETUP, email: "keeper@example.com", name: "K", password: PASSWORD });
    for (let n = 0; n < 7; n++) codes.push((await site.send("auth/sign-in/email", { email: "keeper@example.com", password: `wrong-password-${n}` }, "", { "x-caller": "10.9.9.9" })).status);
    assert.deepEqual([codes.slice(0, 5), codes.at(-1)], [[401, 401, 401, 401, 401], 429]);
  },
  "Invitations: once, for one email, for a week, and kept only as a fingerprint": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, owner);
    const { key } = await site.ok("member.invite", { project, email: "New@Example.com", role: "climber" }, owner);
    assert(!JSON.stringify(await db.all("SELECT * FROM invitations")).includes(key));
    assert.equal((await site.send("invitation.accept", { key }, owner)).status, 404); // signed in as someone else
    assert.equal((await site.send("invitation.accept", { key, name: "N", password: "short" })).status, 422); // a mistake doesn't use it up
    const both = await Promise.all([1, 2].map(() => site.send("invitation.accept", { key, name: "N", password: PASSWORD }))); assert.equal(both.filter(r => r.status === 200).length, 1);
    const late = await site.ok("member.invite", { project, email: "late@example.com", role: "climber" }, owner); await db.batch([{ sql: "UPDATE invitations SET ends = '2020-01-01' WHERE used IS NULL" }]);
    assert.equal((await site.send("invitation.accept", { key: late.key, name: "L", password: PASSWORD })).status, 404);
  },
  "The door: other sites, odd requests and mistakes give nothing away": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site);
    assert.deepEqual([(await site.send("me", {}, owner, { origin: "https://evil.example" })).status, (await site.send("me", {}, owner, { "content-type": "text/plain" })).status, (await site.send("me", {}, owner, {}, "GET")).status], [403, 403, 403]);
    assert.deepEqual([(await site.send("me", "{", owner)).status, (await site.send("me", { extra: 1 }, owner)).status, (await site.send("me", "[]", owner)).status, (await site.send("me", `"${"x".repeat(1_000_001)}"`, owner)).status], [400, 422, 422, 413]);
    for (const path of ["nothing.here", "constructor", "__proto__", "toString"]) assert.equal((await site.send(path, {}, owner)).status, 404, path);
    const r = await site.send("me", {}, owner); assert.deepEqual([r.headers.get("cache-control"), r.headers.get("x-content-type-options")], ["no-store", "nosniff"]);
    const cookies = await site.send("auth/sign-in/email", { email: "keeper@example.com", password: PASSWORD }); for (const c of cookies.headers.getSetCookie().filter(c => !/=;/.test(c))) assert(/HttpOnly/i.test(c) && /Secure/i.test(c) && /SameSite=Lax/i.test(c), c);
  },
  "Every action, tried by everyone: only those named here get in": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, done = await w.round();
    const form = await w.fill(w.lead, done, "seen", "1"); await w.fill(w.climber, done, "own", "4"); await site.ok("collection.release", { collection: done }, w.lead);
    const { finding } = gone("coaching.finding") ? { finding: "" } : await site.ok("coaching.finding", { collection: done, observation: "SECRET", sources: ["rope"] }, w.lead), { report } = gone("report.freeze") || gone("comparison.read") ? { report: "" } : await site.ok("report.freeze", { collection: done, kind: "comparison", title: "R" }, w.lead);
    const people = { nobody: "", stranger: w.stranger, other: w.other, climber: w.climber, lead: w.lead, farLead: w.farLead, chief: w.chief, clerk: w.clerk, owner: w.owner };
    const all = Object.keys(people), c = { collection: done }, p = { project };
    // For each action: a request, and who may get past the check.
    const table: Record<string, [object, string[]]> = {
      "copy.about": [{}, all.slice(1)], "copy.template": [{ name: "Crew" }, ["owner"]], "backup.make": [p, ["owner"]], "backup.look": [{ file: "x" }, ["owner"]], "backup.restore": [{ file: "x" }, ["owner"]], "project.erase": [{ ...p, typeTheName: "no" }, ["owner"]], "results.bring": [{ ...p, format: {}, text: "x", roundFor: ["x"] }, ["owner"]],
      "template.check": [{ file: "{}" }, all.slice(1)], "template.share": [p, ["owner", "clerk"]], "parts.list": [p, ["owner", "clerk"]], "parts.switch": [{ ...p, part: Object.keys(ABOUTS)[0], on: true }, ["owner"]], "addon.look": [{ ...p, addOn: {} }, ["owner"]], "addon.install": [{ ...p, addOn: {}, approved: true }, ["owner"]], "addon.remove": [{ ...p, id: "x" }, ["owner"]],
      "copy.claim": [{ setupKey: SETUP, email: "z@example.com", name: "Z", password: PASSWORD }, []], "copy.state": [{}, all], "collection.kit": [c, ["climber", "lead", "chief", "owner"]], "overview.read": [p, ["lead", "farLead", "owner"]], "between.read": [p, ["lead", "farLead", "owner"]], "history.read": [{ ...p, person: w.who.climber }, ["lead", "farLead", "owner"]], "scores.list": [p, ["owner"]], "official.read": [c, ["owner"]], "answers.read": [c, ["owner"]], "report.list": [p, ["lead", "farLead", "owner"]], "draft.read": [p, ["owner", "clerk"]], "draft.save": [{ ...p, template: {}, revision: 0, base: "1.0.0" }, ["owner", "clerk"]], "draft.drop": [p, ["owner", "clerk"]], "draft.publish": [{ ...p, revision: 9, version: "9.0.0" }, ["owner", "clerk"]], "draft.rebase": [{ ...p, revision: 9 }, ["owner", "clerk"]], "version.list": [p, ["owner", "clerk"]], "version.read": [{ ...p, version: "1.0.0" }, ["owner", "clerk"]], "version.use": [{ ...p, version: "9.0.0" }, ["owner"]], "layout.save": [{ ...p, layouts: [], version: "9.0.0" }, ["owner", "clerk"]],
      "link.list": [c, ["owner", "clerk"]], "link.close": [{ ...c, link: "x" }, ["owner", "clerk"]], "pass.make": [{ ...c, perspective: "own", name: "P" }, ["owner", "clerk"]], "pass.renew": [{ ...c, perspective: "own", person: "x" }, ["owner", "clerk"]], "seat.list": [c, ["owner", "clerk"]], "people.list": [p, ["owner", "clerk"]], "form.mine": [p, all.filter(x => x !== "nobody" && x !== "stranger")],
      "collection.list": [p, ["owner", "clerk", "lead", "farLead", "chief"]], "request.list": [p, ["owner", "lead", "farLead"]], "request.status": [{ ...p, request: "x", status: "s" }, ["owner", "lead", "farLead"]], "link.look": [{ link: "nope" }, []], "pass.look": [{ key: "nope" }, []], "pass.start": [{ key: "nope" }, []], "pass.ask": [{ key: "nope" }, []], "form.move": [{ key: "nope" }, []], "form.arrive": [{ move: "nope" }, []], "project.read": [p, all.filter(x => x !== "nobody" && x !== "stranger")], "me": [{}, all.slice(1)], "project.example": [{ name: "Crew" }, ["owner"]], "project.create": [{ name: "N", template: crew() }, ["owner"]],
      "member.invite": [{ ...p, email: "q@example.com", role: "climber" }, ["owner"]], "invitation.accept": [{ key: "nope" }, []], "invitation.look": [{ key: "nope" }, []], "invitation.list": [p, ["owner"]], "invitation.cancel": [{ ...p, invitation: "x" }, ["owner"]], "member.list": [p, ["owner", "clerk"]], "member.change": [{ ...p, account: w.who.climber, reach: [] }, ["owner"]], "member.remove": [{ ...p, account: "no-such-account" }, ["owner"]], "log.read": [p, ["owner", "clerk"]],
      "template.read": [p, ["owner", "clerk"]], "template.publish": [{ ...p, template: {} }, ["owner", "clerk"]], "collection.open": [{ ...p, label: "L" }, ["owner", "clerk"]], "seat.give": [{ ...c, perspective: "own", account: "x" }, ["owner", "clerk"]], "link.make": [c, ["owner", "clerk"]],
      "form.begin": [{ link: "nope" }, []], "seat.begin": [{ ...c, perspective: "seen" }, ["lead"]], "form.read": [{ form }, ["lead"]], "form.save": [{ form, revision: 1, answers: {} }, ["lead"]], "form.send": [{ form, revision: 1 }, ["lead"]], "form.help": [{ form, item: "rope", type: "t", request: "r" }, ["lead"]], "result.own": [{ form }, []],
      "form.reopen": [{ ...c, perspective: "none" }, ["lead", "owner"]], "collection.release": [c, ["lead", "owner"]], "comparison.read": [c, ["climber", "lead", "owner"]], "teams.read": [c, ["owner"]], "totals.read": [p, ["chief", "owner"]], "comments.read": [c, ["owner"]], "themes.save": [{ ...c, themes: [] }, ["owner"]], "themes.read": [c, ["chief", "owner"]],
      "report.freeze": [{ ...c, kind: "comparison", title: "T" }, ["lead", "owner"]], "report.read": [{ report }, ["lead", "owner"]], "report.kit": [{ report }, ["lead", "owner"]], "coaching.read": [c, ["climber", "lead", "owner"]], "coaching.finding": [{ ...c, observation: "o", sources: ["s"] }, ["lead", "owner"]], "coaching.action": [{ ...c, finding, text: "t" }, ["climber", "lead", "owner"]],
    };
    // Lines about a part that was taken out don't count.
    for (const name of Object.keys(table)) if (gone(name) || (name.startsWith("report.") && !report)) delete table[name];
    // These parts have the same test in their own folder, with onlyThese() from who.ts.
    const apart = ["findings", "plan", "calendar", "followup", "review", "coaching", "ai"], real = Object.keys((await openPact({ ...webTools, connectors: { database: db }, setupKey: "" })).actions).filter(a => Object.hasOwn(table, a) || !apart.includes(a.split(".")[0]!)).sort();
    assert.deepEqual(Object.keys(table).sort(), real.filter(x => !gone(x) && (report || !x.startsWith("report."))), "Every action needs a line here that says who may use it");
    for (const [name, [input, allowed]] of Object.entries(table)) for (const [person, cookie] of Object.entries(people)) {
      const r = await site.send(name, input, cookie), past = ![401, 403, 404].includes(r.status), why = `${name} by ${person}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`;
      assert(r.status !== 500, why); assert.equal(past, allowed.includes(person), why);
      if (!past) assert(!/SECRET|North|rope/.test(JSON.stringify(r.body)), why);
    }
  },
  "What doesn't exist and what isn't yours look exactly the same": async (db, raw) => {
    const w = await crewSite(db, raw), c = await w.round();
    for (const name of ["comparison.read", "teams.read", "themes.read", "coaching.read", "collection.release"]) { const [real, fake] = await Promise.all([c, "made-up-id"].map(collection => w.site.send(name, { collection }, w.stranger))); assert.deepEqual([real!.status, real!.body], [fake!.status, fake!.body], name); }
  },
  "Before release: each side sees only its own form, and the one who releases waits for both": async (db, raw) => {
    const w = await crewSite(db, raw), { site } = w, c = await w.round(), draft = await w.fill(w.climber, c, "own", "2", false);
    await w.fill(w.lead, c, "seen", "1");
    const early = await site.send("comparison.read", { collection: c }, w.lead); assert.deepEqual(early.body, { status: "waiting", excluded: [{ perspective: "own", reason: "Not sent yet." }], urgent: true });
    assert.equal((await site.send("comparison.read", { collection: c }, w.climber)).status, 404); assert.equal((await site.send("form.read", { form: draft }, w.lead)).status, 404); assert.equal((await site.send("collection.release", { collection: c }, w.lead)).status, 422);
    await site.ok("form.send", { form: draft, revision: 2 }, w.climber);
    assert.equal((await site.ok("comparison.read", { collection: c }, w.lead)).rows[0].gap, 1);
    for (const name of ["comparison.read", "coaching.read"]) assert.equal((await site.send(name, { collection: c }, w.climber)).status, 404, name);
    await site.ok("collection.release", { collection: c }, w.lead); assert.equal((await site.ok("comparison.read", { collection: c }, w.climber)).notes.seen.rope, "SECRET seen");
    await site.ok("form.reopen", { collection: c, perspective: "seen" }, w.lead); assert.equal((await site.send("comparison.read", { collection: c }, w.climber)).status, 404);
  },
  "Permissions change at once, and nobody can give themselves more": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, c = await w.round(), chief = await accountOf(site, w.chief), clerk = await accountOf(site, w.clerk), owner = await accountOf(site, w.owner); await w.fill(w.lead, c, "seen", "1"); await w.fill(w.climber, c, "own", "4"); await site.ok("collection.release", { collection: c }, w.lead);
    const read = async () => (await site.send("comparison.read", { collection: c }, w.chief)).status;
    assert.equal(await read(), 404); assert.equal((await site.send("member.change", { project, account: chief, allowed: ["setup"] }, w.owner)).status, 422);
    await site.ok("member.change", { project, account: chief, allowed: ["comparisons"] }, w.owner); assert.equal(await read(), 200);
    await site.ok("member.change", { project, account: chief, allowed: [] }, w.owner); assert.equal(await read(), 404);
    assert.equal((await site.send("member.change", { project, account: clerk, owner: true }, w.clerk)).status, 404);
    const sneaky = crew(); sneaky.version = "2.0.0"; sneaky.privacy!.access!.find(a => a.role === "clerk")!.may.push("comparisons"); assert.match((await site.send("template.publish", { project, template: sneaky }, w.clerk)).body.error, /Only a project owner/);
    assert.equal((await site.send("member.change", { project, account: owner, owner: false }, w.owner)).status, 422); assert.equal((await site.send("member.remove", { project, account: owner }, w.owner)).status, 422);
    const less = crew(); less.version = "2.0.0"; less.privacy!.access!.find(a => a.role === "climber")!.may = ["fill-form"]; await site.ok("template.publish", { project, template: less }, w.owner); assert.equal((await site.send("comparison.read", { collection: c }, w.climber)).status, 404);
    await site.ok("member.remove", { project, account: w.who.lead }, w.owner); assert.equal((await site.send("comparison.read", { collection: c }, w.lead)).status, 404);
    const log = await site.ok("log.read", { project }, w.owner); assert(log.some((l: { what: string }) => l.what === "Removed someone")); assert(!/SECRET/.test(JSON.stringify(log)));
  },
  "Group results: closed while a round is open, safe once it is closed, and no way back in": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "S", template: shifts() }, owner), { collection } = await site.ok("collection.open", { project, label: "June" }, owner);
    const hands = (await site.ok("link.make", { collection, role: "hand" }, owner)).key, heads = (await site.ok("link.make", { collection, role: "head" }, owner)).key, head = await join(site, owner, project, "head", { role: "head", reach: "all" });
    const fill = async (link: string, x: string, y: string, again?: string) => { const { key } = await site.ok("form.begin", { link, ...(again ? { again } : {}) }), { revision } = await site.ok("form.save", { key, revision: 1, answers: { x, y, say: `SECRET ${x}${y}` }, notes: { x: "SECRET NOTE" } }); await site.ok("form.send", { key, revision }); return key as string; };
    const first = await fill(hands, "1", "4"); await fill(hands, "3", "4"); await fill(heads, "4", "4");
    const live = await site.ok("teams.read", { collection }, head); assert.deepEqual([live.closed, live.sent, live.official.overall, "facts" in live], [false, 3, 100, false]);
    assert.equal((await site.send("comments.read", { collection }, owner)).status, 422);
    assert.equal((await site.ok("result.own", { key: first })).overall, 62.5); assert.equal((await site.send("result.own", { key: "made-up" })).status, 404); assert.equal((await site.send("form.read", { form: "x", key: "made-up" })).status, 404);
    const unfinished = (await site.ok("form.begin", { link: hands })).key;
    await site.ok("collection.release", { collection }, owner);
    assert.equal((await site.send("form.send", { key: unfinished, revision: 1 })).status, 409); assert.equal((await site.send("form.begin", { link: hands })).status, 422);
    const { facts } = await site.ok("teams.read", { collection }, head), y = facts.items.find((i: { id: string }) => i.id === "y"), x = facts.items.find((i: { id: string }) => i.id === "x");
    assert.deepEqual([facts.columns.map((c: { count: number }) => c.count), x.columns[1].counts, y.columns[1]], [[1, 2], [1, 0, 1, 0], null]); // both hands said 4 to Y, so it is hidden
    assert.equal(facts.columns[1].scores.sections[0].score, null); assert(!/SECRET/.test(JSON.stringify(facts)));
    const said = await site.ok("comments.read", { collection }, owner); assert.equal(said.length, 3); assert(!/form|role|date/.test(Object.keys(said[0]).join()));
    assert.equal((await site.send("comments.read", { collection }, head)).status, 404);
    await site.ok("themes.save", { collection, themes: [{ label: "Many", comments: said.map((s: { id: string }) => s.id), quote: said[0].id }, { label: "ONLY ONE", comments: [said[1].id] }] }, owner);
    assert.deepEqual(await site.ok("themes.read", { collection }, head), { themes: [{ label: "Many", atLeast: 2, quote: said[0].text }], someHidden: true });
  },
  "Someone who answers again counts once. In an anonymous project two forms are never linked": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), go = async (template: Template, role?: string) => {
      const { project } = await site.ok("project.create", { name: template.id, template }, owner), { collection } = await site.ok("collection.open", { project, label: "One" }, owner), link = (await site.ok("link.make", { collection, ...(role ? { role } : {}) }, owner)).key;
      let again: string | undefined; for (let n = 0; n < 3; n++) { const { key } = await site.ok("form.begin", { link, ...(again ? { again } : {}) }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers: role ? { x: "1", y: "4" } : { say: "hi" } })).revision }); again = key; }
      return db.all<{ person: string | null; sent: string }>("SELECT person, sent FROM forms WHERE collection = ?", [collection]);
    };
    const named = await go(shifts(), "hand"), nameless = await go({ schema: "pact-template/0.3", id: "box", version: "1.0.0", privacy: { anonymous: true, minGroup: 3 }, items: [{ id: "say", text: "Say", type: "text" }] } as Template);
    assert.equal(new Set(named.map(f => f.person)).size, 1); assert(named[0]!.person); assert.deepEqual(nameless.map(f => [f.person, f.sent.length]), [[null, 10], [null, 10], [null, 10]]);
  },
  "Totals: two rounds about one person are one person, and sending the same again moves nothing": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, totals = () => site.ok("totals.read", { project }, w.chief), one = await w.finish("1", w.climber);
    await w.finish("4", w.climber); assert.equal((await totals()).everyone, null);
    await w.finish("2", w.other); const two = await totals(); assert.deepEqual([two.everyone.count, two.everyone.average], [2, 3]); // the climber's newest round, and the other's
    await w.finish("4", await w.extra("third")); assert.deepEqual(await totals(), two);
    await site.ok("form.reopen", { collection: one, perspective: "seen" }, w.lead); const seat = await site.ok("seat.begin", { collection: one, perspective: "seen" }, w.lead), again = await site.ok("form.read", seat, w.lead); await site.ok("form.send", { ...seat, revision: again.revision }, w.lead); await site.ok("collection.release", { collection: one }, w.lead);
    assert.deepEqual(await totals(), two);
    await w.finish("1", await w.extra("fourth")); const looks = await Promise.all([totals(), totals(), totals()]); assert.deepEqual(looks.map(l => l.everyone.count), [4, 4, 4]); assert.equal(JSON.parse((await db.all<{ body: string }>("SELECT body FROM snapshots"))[0]!.body).length, 2);
  },
  "Totals move on several people at a time, so the change never shows one person": async (db, raw) => {
    const w = await crewSite(db, raw), { site, project } = w, totals = () => site.ok("totals.read", { project }, w.chief);
    let n = 0; const finish = async (rope: string) => { await w.finish(rope, await w.extra(`p${n++}`)); };
    await finish("1"); assert.equal((await totals()).everyone, null);
    await finish("4"); const two = await totals(); assert.deepEqual([two.everyone.count, two.everyone.average], [2, 2.8]); assert(!/SECRET|climber/.test(JSON.stringify(two)));
    await finish("2"); assert.deepEqual(await totals(), two);
    await finish("3"); assert.equal((await totals()).everyone.count, 4);
  },

  // ---------- Holes a separate reviewer found on December 21, 2026. Each one stays closed. ----------
  "Being asked for a form opens nothing, and nobody is added after release": async (db, raw) => {
    const w = await crewSite(db, raw), { site } = w, c = await w.round(), other = await accountOf(site, w.other), farLead = await accountOf(site, w.farLead);
    assert.equal((await site.send("seat.give", { collection: c, perspective: "own", account: other }, w.clerk)).status, 422); // the side is taken
    await w.fill(w.lead, c, "seen", "1"); await w.fill(w.climber, c, "own", "4"); await site.ok("collection.release", { collection: c }, w.lead);
    for (const [perspective, account, cookie] of [["own", other, w.other], ["seen", farLead, w.farLead]] as const) { assert.equal((await site.send("seat.give", { collection: c, perspective, account }, w.clerk)).status, 422); assert.equal((await site.send("comparison.read", { collection: c }, cookie)).status, 404); }
    const fresh = (await site.ok("collection.open", { project: w.project, label: "2", groups: [{ by: "valley", name: "North" }] }, w.owner)).collection; await site.ok("seat.give", { collection: fresh, perspective: "seen", account: farLead }, w.clerk);
    assert.equal((await site.send("coaching.read", { collection: fresh }, w.farLead)).status, 404);
  },
  "Turning on two-step signs out anyone who got in with only the password": async (db, raw) => {
    const site = await open(db, raw); await site.ok("copy.claim", { setupKey: SETUP, email: "keeper@example.com", name: "K", password: PASSWORD });
    const thief = await site.enter("keeper@example.com"), mine = await site.twoSteps(await site.enter("keeper@example.com"));
    assert.equal((await site.send("me", {}, thief)).status, 401); assert.equal((await site.ok("me", {}, mine.cookie)).twoStep, true);
    // "Trust this device" is not taken, so the next sign-in needs a code again.
    const half = await site.send("auth/sign-in/email", { email: "keeper@example.com", password: PASSWORD }), full = await site.send("auth/two-factor/verify-totp", { code: await phoneCode(mine.uri), trustDevice: true }, half.cookie); assert.equal(full.status, 200);
    const again = await site.send("auth/sign-in/email", { email: "keeper@example.com", password: PASSWORD }, `${half.cookie}; ${full.cookie}`); assert.equal(again.body.twoFactorRedirect, true);
    const changed = await site.send("auth/change-password", { currentPassword: PASSWORD, newPassword: PASSWORD + "-new" }, mine.cookie); assert.equal(changed.status, 200, JSON.stringify(changed.body)); assert.equal((await site.send("me", {}, full.cookie)).status, 401);
  },
  "Two owners who remove each other at the same moment: one stays": async (db, raw) => {
    const site = await open(db, raw), a = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, a), b = await join(site, a, project, "second", { owner: true }), ids = [await accountOf(site, a), await accountOf(site, b)] as const;
    for (const how of [["member.change", { owner: false, role: "chief" }], ["member.remove", {}]] as const) {
      await db.batch([{ sql: "UPDATE members SET owner = 1" }]);
      await Promise.all([site.send(how[0], { project, account: ids[1], ...how[1] }, a), site.send(how[0], { project, account: ids[0], ...how[1] }, b)]);
      assert.equal((await db.all("SELECT 1 FROM members WHERE owner = 1")).length, 1, how[0]);
    }
  },
  "An invitation for someone who has an account waits until they sign in": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, owner), { project: two } = await site.ok("project.create", { name: "Y", template: crew() }, owner), person = await join(site, owner, project, "person", { role: "climber" }, false);
    const { key } = await site.ok("member.invite", { project: two, email: "person@example.com", role: "climber" }, owner);
    assert.equal((await site.send("invitation.accept", { key, name: "Someone", password: PASSWORD })).status, 422); assert.equal((await db.all("SELECT 1 FROM members WHERE project = ?", [two])).length, 1);
    await site.ok("invitation.accept", { key }, person); assert.equal((await site.ok("me", {}, person)).projects.length, 2);
  },
  "Someone who was removed can't come back with a spare invitation": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, owner), second = await join(site, owner, project, "second", { owner: true }), account = await accountOf(site, second);
    const spare = await site.ok("member.invite", { project, email: "second@example.com", owner: true }, second), friend = await site.ok("member.invite", { project, email: "friend@example.com", owner: true }, second), plain = await site.ok("member.invite", { project, email: "plain@example.com", role: "climber" }, owner);
    await site.ok("member.remove", { project, account }, owner);
    assert.equal((await site.send("invitation.accept", { key: spare.key }, second)).status, 404); assert.equal((await site.send("invitation.accept", { key: friend.key, name: "F", password: PASSWORD })).status, 404);
    const [left] = await site.ok("invitation.list", { project }, owner); assert.equal(left.email, "plain@example.com"); await site.ok("invitation.cancel", { project, invitation: left.invitation }, owner); assert.equal((await site.send("invitation.accept", { key: plain.key, name: "P", password: PASSWORD })).status, 404);
    assert.match(JSON.stringify(await site.ok("log.read", { project }, owner)), /friend@example\.com/);
  },
  "With two sides, no score shows before the other side is in, and a third side's notes stay out": async (db, raw) => {
    const three = crew(), site = await open(db, raw), owner = await keeper(site); three.sections = [{ id: "a", name: "A", weight: 100 }]; three.items!.forEach(i => { i.section = "a"; }); three.organization!.perspectives!.push({ id: "third", label: "Third", role: "clerk" }); three.privacy!.access!.find(a => a.role === "clerk")!.may.push("fill-form");
    three.rules = [{ id: "l", kind: "band", appliesTo: ["overall"], explain: "x", bands: [{ band: "a", from: 50 }, { band: "b", below: 50 }] }, { id: "o", kind: "select", from: { role: "climber" }, explain: "x" }];
    const { project } = await site.ok("project.create", { name: "T", template: three }, owner), { collection } = await site.ok("collection.open", { project, label: "1" }, owner), people = { seen: await join(site, owner, project, "lead", { role: "lead" }), own: await join(site, owner, project, "climber", { role: "climber" }, false), third: await join(site, owner, project, "clerk", { role: "clerk" }) };
    const fill = async (side: keyof typeof people) => { await site.ok("seat.give", { collection, perspective: side, account: await accountOf(site, people[side]) }, owner); const { form } = await site.ok("seat.begin", { collection, perspective: side }, people[side]); await site.ok("form.send", { form, revision: (await site.ok("form.save", { form, revision: 1, answers: { rope: "3", radio: "2" }, notes: { rope: `note ${side}` } }, people[side])).revision }, people[side]); return form as string; };
    const form = await fill("own"); assert.equal((await site.ok("teams.read", { collection }, owner)).official, null);
    assert.equal((await site.send("form.help", { form, item: "rope", type: "t", request: "late" }, people.own)).status, 422);
    await fill("seen"); await fill("third"); await site.ok("collection.release", { collection }, owner); assert.deepEqual(Object.keys((await site.ok("comparison.read", { collection }, people.own)).notes).sort(), ["own", "seen"]);
  },
  "One person who answers twice is still one person, and a raised minimum counts for old rounds too": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "S", template: shifts() }, owner);
    const round = async (people: number, twice: boolean) => { const { collection } = await site.ok("collection.open", { project, label: "R" }, owner), link = (await site.ok("link.make", { collection, role: "hand" }, owner)).key; let again: string | undefined; for (let n = 0; n < people + (twice ? 1 : 0); n++) { const { key } = await site.ok("form.begin", { link, ...(twice && again ? { again } : {}) }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers: { x: String(1 + (n % 4)), y: "2", say: `words ${n}` } })).revision }); again = key; } await site.ok("collection.release", { collection }, owner); return collection as string; };
    assert.equal((await site.send("comments.read", { collection: await round(1, true) }, owner)).status, 422);
    const c = await round(3, false), said = await site.ok("comments.read", { collection: c }, owner); await site.ok("themes.save", { collection: c, themes: [{ label: "T", comments: said.map((s: { id: string }) => s.id) }] }, owner);
    assert.equal((await site.ok("teams.read", { collection: c }, owner)).facts.columns.length, 1); assert.equal((await site.ok("themes.read", { collection: c }, owner)).themes.length, 1);
    await site.ok("template.publish", { project, template: shifts({ version: "2.0.0", privacy: { ...shifts().privacy, minGroup: 5 } }) }, owner);
    assert.equal((await site.ok("teams.read", { collection: c }, owner)).facts.columns.length, 0); assert.equal((await site.ok("themes.read", { collection: c }, owner)).themes.length, 0); assert.equal((await site.send("comments.read", { collection: c }, owner)).status, 422);
  },
  "What a form said before it was opened again is kept, and the log says which side": async (db, raw) => {
    const w = await crewSite(db, raw), { site } = w, c = await w.round(); await w.fill(w.lead, c, "seen", "1"); await site.ok("form.reopen", { collection: c, perspective: "seen" }, w.lead);
    assert.deepEqual(await db.all("SELECT value FROM earlier WHERE item = 'rope'"), [{ value: '"1"' }]); await assert.rejects(db.batch([{ sql: "DELETE FROM earlier" }]), /can not be changed/);
    assert((await site.ok("log.read", { project: w.project }, w.owner)).some((l: { what: string; about: string }) => l.what === "Opened a form again" && l.about.endsWith(" seen")));
  },
  "Many people joining at the same moment all get in": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, owner), keys = [];
    for (let n = 0; n < 6; n++) keys.push((await site.ok("member.invite", { project, email: `p${n}@example.com`, role: "climber" }, owner)).key);
    assert.deepEqual((await Promise.all(keys.map(key => site.send("invitation.accept", { key, name: "P", password: PASSWORD })))).map(r => r.status), [200, 200, 200, 200, 200, 200]);
  },
  "A spare invitation can't undo a lowered role": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, owner), person = await join(site, owner, project, "person", { role: "lead", reach: "all" }), spare = await site.ok("member.invite", { project, email: "person@example.com", role: "lead", reach: "all" }, owner);
    await site.ok("member.change", { project, account: await accountOf(site, person), role: "climber", reach: [] }, owner);
    assert.equal((await site.send("invitation.accept", { key: spare.key }, person)).status, 404);
  },
  "Signing in with only a password while two-step is being turned on gives nothing": async (db, raw) => {
    const site = await open(db, raw); await site.ok("copy.claim", { setupKey: SETUP, email: "keeper@example.com", name: "K", password: PASSWORD });
    for (const wait of [0, 5, 10, 15, 20, 30]) {
      await db.batch([{ sql: 'UPDATE "user" SET "twoFactorEnabled" = 0' }, { sql: 'DELETE FROM "twoFactor"' }, { sql: 'DELETE FROM "rateLimit"' }]);
      const mine = await site.enter("keeper@example.com"), { totpURI } = await site.ok("auth/two-factor/enable", { password: PASSWORD }, mine), code = await phoneCode(totpURI);
      const thief = site.send("auth/sign-in/email", { email: "keeper@example.com", password: PASSWORD }); await new Promise(done => setTimeout(done, wait));
      assert.equal((await site.send("auth/two-factor/verify-totp", { code }, mine)).status, 200);
      const { cookie } = await thief; assert.equal((await site.send("me", {}, cookie)).status, 401, `${wait} ms`);
    }
  },
  "Joining and changing passwords at the same moment all work, and one seat goes to one person": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "X", template: crew() }, owner), people = await Promise.all(["a", "b", "c"].map(n => join(site, owner, project, n, { role: "climber" }, false))), keys = [];
    for (let n = 0; n < 3; n++) keys.push((await site.ok("member.invite", { project, email: `n${n}@example.com`, role: "climber" }, owner)).key);
    const all = await Promise.all([...keys.map(key => site.send("invitation.accept", { key, name: "N", password: PASSWORD })), ...people.map(cookie => site.send("auth/change-password", { currentPassword: PASSWORD, newPassword: PASSWORD + "2" }, cookie))]);
    assert.deepEqual(all.map(r => r.status), [200, 200, 200, 200, 200, 200], JSON.stringify(all.map(r => r.body)));
    const { collection } = await site.ok("collection.open", { project, label: "1" }, owner), accounts = (await site.ok("member.list", { project }, owner)).filter((m: { role: string }) => m.role === "climber").map((m: { account: string }) => m.account);
    const seats = await Promise.all(accounts.map((account: string) => site.send("seat.give", { collection, perspective: "own", account }, owner))); assert.equal(seats.filter(r => r.status === 200).length, 1);
  },
};

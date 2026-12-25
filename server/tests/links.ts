// Private links (decision D45), the order of the forms, rounds and requests. The same on both hosts.
import assert from "node:assert/strict";
import type { Template } from "../../engine/src/index.ts";
import type { Database } from "../src/ports.ts";
import { join, keeper, open } from "./door.ts";

const four = { id: "s", default: true, options: ["1", "2", "3", "4"].map(v => ({ value: v, label: `Level ${v}`, points: Number(v) })) };
const kennel = (more: object = {}, collection: object = {}): Template => ({
  schema: "pact-template/0.3", id: "kennel", version: "1.0.0", identity: { name: "Dog walks", purpose: "See how walks go." }, scales: [four], items: [{ id: "lead", text: "Lead", type: "rating", critical: true }, { id: "park", text: "Park", type: "rating", scopes: ["long"] }],
  organization: { roles: [{ id: "boss", label: "Boss", givesName: true }, { id: "walker", label: "Walker", givesName: true }], perspectives: [{ id: "seen", label: "What the boss saw", role: "boss" }, { id: "own", label: "The walker's view", role: "walker" }] },
  privacy: { minGroup: 2, access: [{ role: "boss", may: ["fill-form", "comparisons", "coaching"] }, { role: "walker", may: ["fill-form", "own-comparison"] }] },
  comparison: { direction: { value: "own", minus: "seen" } }, collection: { release: { by: "boss", when: "manual" }, scopes: [{ id: "long", label: "Long walk" }, { id: "short", label: "Short walk" }], supportRequests: { enabled: true, from: ["own"], types: ["gear"], statuses: ["received", "done"] }, ...collection }, ...more,
}) as Template;
type Site = Awaited<ReturnType<typeof open>>;
async function start(db: Database, raw: unknown, template = kennel()) {
  const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Kennel", template }, owner), { collection } = await site.ok("collection.open", { project, label: "Monday" }, owner);
  const pass = (perspective: string, name: string) => site.ok("pass.make", { collection, perspective, name }, owner) as Promise<{ key: string; person: string }>;
  return { site, owner, project: project as string, collection: collection as string, pass };
}
const send = async (site: Site, key: string, answers: object, notes: object = {}) => { const { revision } = await site.ok("form.read", { key }); return site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision, answers, notes })).revision }); };

export const cases: Record<string, (db: Database, raw: unknown) => Promise<void>> = {
  "A private link: no account, one device, and a forwarded link opens nothing": async (db, raw) => {
    const { site, owner, collection, pass } = await start(db, raw), { key, person } = await pass("own", "Maria Lopez");
    for (let n = 0; n < 3; n++) { const look = await site.ok("pass.look", { key }); assert.deepEqual([look.state, look.name, look.questions, look.releasedBy], ["new", "Maria", 2, "Boss"]); assert(!JSON.stringify(look).includes("Lopez")); } // a mail program that opens the link uses nothing up
    const { key: device } = await site.ok("pass.start", { key }); assert.equal((await site.ok("form.read", { key: device })).state, "draft"); await site.ok("form.save", { key: device, revision: 1, answers: { lead: "2" }, notes: { lead: "SECRET" } });
    assert.deepEqual(await site.ok("pass.look", { key }), { state: "taken", asked: false }); assert.equal((await site.send("pass.start", { key })).status, 422);
    for (const wrong of [key, "made-up", person, collection]) assert.equal((await site.send("form.read", { key: wrong })).status, 404);
    const seats = await site.ok("seat.list", { collection }, owner); assert.deepEqual([seats[0].name, seats[0].state, seats[0].opened], ["Maria Lopez", "started", true]); assert(!/SECRET/.test(JSON.stringify([seats, await site.ok("collection.list", { project: (await site.ok("me", {}, owner)).projects[0].id }, owner)])));
    await send(site, device, { lead: "2", park: "3" }); assert.deepEqual(await site.ok("pass.look", { key }), { state: "sent" });
    const rows = JSON.stringify([await db.all("SELECT * FROM passes"), await db.all("SELECT key, moving FROM forms")]); assert(!rows.includes(key) && !rows.includes(device), "Only fingerprints are kept");
  },
  "Two taps at the same moment: one device gets the form": async (db, raw) => {
    const { site, pass } = await start(db, raw), { key } = await pass("own", "Maria"), both = await Promise.all([1, 2, 3].map(() => site.send("pass.start", { key }))); assert.deepEqual(both.map(r => r.status).filter(s => s === 200).length, 1); assert(both.every(r => r.status !== 500));
    await send(site, both.find(r => r.status === 200)!.body.key, { lead: "2" });
  },
  "Another device: a picture code takes the form along, once, and only for minutes": async (db, raw) => {
    const { site, pass } = await start(db, raw), { key } = await pass("own", "Maria"), { key: old } = await site.ok("pass.start", { key }); await site.ok("form.save", { key: old, revision: 1, answers: { lead: "2" } });
    const { move } = await site.ok("form.move", { key: old }), { key: next } = await site.ok("form.arrive", { move }); assert.deepEqual((await site.ok("form.read", { key: next })).answers, { lead: "2" }); assert.equal((await site.send("form.read", { key: old })).status, 404); assert.equal((await site.send("form.arrive", { move })).status, 404);
    const late = await site.ok("form.move", { key: next }); await db.batch([{ sql: "UPDATE forms SET moving_ends = '2020-01-01'" }]); assert.equal((await site.send("form.arrive", { move: late.move })).status, 404);
    await send(site, next, { lead: "2" }); assert.equal((await site.send("form.move", { key: next })).status, 409);
  },
  "Locked out: asking for a new link, and what the new link never shows": async (db, raw) => {
    const { site, owner, collection, pass } = await start(db, raw), { key, person } = await pass("own", "Maria"), { key: device } = await site.ok("pass.start", { key }); await site.ok("form.save", { key: device, revision: 1, answers: { lead: "1" }, notes: { lead: "SECRET" } }); await site.ok("form.help", { key: device, item: "lead", type: "gear", request: "SECRET help" });
    await site.ok("pass.ask", { key }); assert((await site.ok("seat.list", { collection }, owner))[0].asked); assert.deepEqual(await site.ok("pass.look", { key }), { state: "taken", asked: true });
    const { key: again } = await site.ok("pass.renew", { collection, perspective: "own", person }, owner); assert.equal((await site.send("form.read", { key: device })).status, 404); assert.deepEqual(await site.ok("pass.look", { key }), { state: "closed" }); assert.equal((await site.send("pass.start", { key })).status, 422);
    const { key: now } = await site.ok("pass.start", { key: again }), form = await site.ok("form.read", { key: now }); assert.deepEqual([form.answers, form.notes, form.state], [{}, {}, "draft"], "The owner makes the new link, so it must not show what was written"); assert(!/SECRET/.test(JSON.stringify([form, await db.all("SELECT details FROM requests")])));
    await send(site, now, { lead: "3" }); assert.equal((await site.send("pass.renew", { collection, perspective: "own", person }, owner)).status, 422);
  },
  "Results: a link never shows them, and the right person gets them after signing in": async (db, raw) => {
    const { site, owner, project, collection, pass } = await start(db, raw), one = await pass("seen", "Bo Boss"), two = await pass("own", "Maria Lopez"), a = (await site.ok("pass.start", { key: one.key })).key, b = (await site.ok("pass.start", { key: two.key })).key;
    await send(site, a, { lead: "1" }, { lead: "SECRET seen" }); assert.equal((await site.send("collection.release", { collection }, owner)).status, 422); await send(site, b, { lead: "4" }); await site.ok("collection.release", { collection }, owner);
    for (const key of [a, b, one.key, two.key]) { assert.equal((await site.send("comparison.read", { collection, key })).status, 422); assert.equal((await site.send("comparison.read", { collection })).status, 401); const own = await site.send("form.read", { key }); assert(key === a || !/SECRET/.test(JSON.stringify(own.body))); }
    const invite = await site.ok("member.invite", { project, email: "maria@example.com", role: "walker", person: two.person }, owner), other = await join(site, owner, project, "other", { role: "walker" }, false); assert.equal((await site.send("comparison.read", { collection }, other)).status, 404);
    await site.ok("invitation.accept", { key: invite.key, name: "Maria Lopez", password: "only-for-these-tests" }); const maria = await site.enter("maria@example.com"); assert.equal((await site.ok("comparison.read", { collection }, maria)).notes.seen.lead, "SECRET seen");
    assert.equal((await site.send("form.read", { key: b })).status, 404, "The old device no longer opens the form"); assert.deepEqual((await site.ok("form.mine", { project }, maria)).map((f: { state: string; released: boolean }) => [f.state, f.released]), [["sent", true]]);
    assert.equal((await site.send("member.invite", { project, email: "x@example.com", role: "walker", person: two.person }, owner)).status, 422);
  },
  "An owner can ask everyone to sign in instead": async (db, raw) => {
    const { site, owner, collection } = await start(db, raw, kennel({}, { invitation: { requireSignIn: true } })); const r = await site.send("pass.make", { collection, perspective: "own", name: "M" }, owner); assert.equal(r.status, 422); assert.match(r.body.error, /asks everyone to sign in/);
  },
  "Order: the second side waits, and sees what the first one chose": async (db, raw) => {
    const { site, pass } = await start(db, raw, kennel({}, { sequence: ["seen", "own"], scopeSetBy: "seen", scopeShownTo: ["own"] })), one = await pass("seen", "Bo"), two = await pass("own", "Maria");
    assert.deepEqual([(await site.ok("pass.look", { key: one.key })).scopes.length, (await site.ok("pass.look", { key: two.key })).scopes.length], [2, 0]); const early = await site.send("pass.start", { key: two.key }); assert.equal(early.status, 422); assert.match(early.body.error, /has to be sent first/); assert.equal((await site.ok("pass.look", { key: two.key })).state, "new", "Trying too early doesn't use the link up");
    const { key: a } = await site.ok("pass.start", { key: one.key, scope: "short" }); assert.equal((await site.send("pass.start", { key: two.key })).status, 422); await send(site, a, { lead: "2" });
    const { key: b } = await site.ok("pass.start", { key: two.key }), form = await site.ok("form.read", { key: b }); assert.deepEqual([form.scope, form.questions.map((q: { id: string }) => q.id)], ["short", ["lead"]]);
  },
  "Requests for help show once both sides are in, and the person sees what happens": async (db, raw) => {
    const { site, owner, project, pass } = await start(db, raw), one = await pass("seen", "Bo"), two = await pass("own", "Maria"), b = (await site.ok("pass.start", { key: two.key })).key; await site.ok("form.help", { key: b, item: "lead", type: "gear", request: "SECRET new leads" }); await send(site, b, { lead: "4" });
    const list = () => site.ok("request.list", { project }, owner); assert.deepEqual(await list(), []); await send(site, (await site.ok("pass.start", { key: one.key })).key, { lead: "2" }); const [r] = await list(); assert.deepEqual([r.request, r.from, r.history.length], ["SECRET new leads", "Maria", 1]);
    assert.equal((await site.send("request.status", { project, request: r.id, status: "lost" }, owner)).status, 422); assert.equal((await site.send("request.status", { project, request: "x", status: "done" }, owner)).status, 404); await site.ok("request.status", { project, request: r.id, status: "done", note: "Bought two" }, owner); assert.deepEqual((await site.ok("form.read", { key: b })).requests[0].history.map((h: { status: string }) => h.status), ["received", "done"]);
  },
  "A shared form link can be closed, and says so": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Box", template: { schema: "pact-template/0.3", id: "box", version: "1.0.0", identity: { name: "Idea box" }, privacy: { anonymous: true, minGroup: 3 }, items: [{ id: "say", text: "Say", type: "text" }] } }, owner), { collection } = await site.ok("collection.open", { project, label: "May" }, owner), { key: link } = await site.ok("link.make", { collection }, owner);
    const look = await site.ok("link.look", { link }); assert.deepEqual([look.state, look.anonymous, look.minGroup, look.questions, look.named], ["open", true, 3, 1, false]); const [l] = await site.ok("link.list", { collection }, owner); assert(!JSON.stringify(l).includes(link)); await site.ok("link.close", { collection, link: l.link }, owner); assert.deepEqual(await site.ok("link.look", { link }), { state: "closed" }); assert.equal((await site.send("form.begin", { link })).status, 404);
  },
};

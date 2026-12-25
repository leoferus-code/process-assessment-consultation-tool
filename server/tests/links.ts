// Private links (decision D45), the order of the forms, rounds and requests. The same on both hosts.
import assert from "node:assert/strict";
import type { Template } from "../../engine/src/index.ts";
import type { Database } from "../src/ports.ts";
import { answerFacts, teamFacts } from "../../engine/src/index.ts";
import type { Response } from "../../engine/src/index.ts";
import { accountOf, crewSite, join, keeper, open, shifts } from "./door.ts";

const four = { id: "s", default: true, options: ["1", "2", "3", "4"].map(v => ({ value: v, label: `Level ${v}`, points: Number(v) })) };
const kennel = (more: object = {}, collection: object = {}): Template => ({
  schema: "pact-template/0.3", id: "kennel", version: "1.0.0", identity: { name: "Dog walks", purpose: "See how walks go." }, scales: [four], items: [{ id: "lead", text: "Lead", type: "rating", critical: true }, { id: "park", text: "Park", type: "rating", scopes: ["long"] }],
  organization: { roles: [{ id: "boss", label: "Boss", givesName: true }, { id: "walker", label: "Walker", givesName: true }], perspectives: [{ id: "seen", label: "What the boss saw", role: "boss" }, { id: "own", label: "The walker's view", role: "walker" }] },
  privacy: { minGroup: 2, access: [{ role: "boss", may: ["fill-form", "comparisons", "coaching"] }, { role: "walker", may: ["fill-form", "own-comparison"] }] },
  comparison: { direction: { value: "own", minus: "seen" } }, collection: { release: { by: "boss", when: "manual" }, scopes: [{ id: "long", label: "Long walk" }, { id: "short", label: "Short walk" }], supportRequests: { enabled: true, from: ["own"], types: ["gear"], statuses: ["received", "done"] }, ...collection }, ...more,
}) as Template;
let again: Awaited<ReturnType<typeof start>> | undefined;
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
  "A shared draft: two people can't overwrite each other, and only an owner changes who sees what": async (db, raw) => {
    const { site, owner, project } = await start(db, raw), clerkKit = kennel(); clerkKit.version = "1.1.0"; clerkKit.organization!.roles!.push({ id: "clerk", label: "Clerk", givesName: true }); clerkKit.privacy!.access!.push({ role: "clerk", may: ["setup"] }); await site.ok("template.publish", { project, template: clerkKit }, owner); const clerk = await join(site, owner, project, "clerk", { role: "clerk", reach: "all" });
    const d = await site.ok("draft.read", { project }, owner); assert.deepEqual([d.revision, d.template.version], [0, "1.1.0"]); const mine = { ...d.template, items: [...d.template.items, { id: "bowl", text: "Bowl", type: "rating" }] };
    assert.deepEqual(await site.ok("draft.save", { project, template: mine, revision: 0, base: "1.1.0" }, owner), { revision: 1, problems: [] }); assert.equal((await site.send("draft.save", { project, template: d.template, revision: 0, base: "1.1.0" }, clerk)).status, 409); assert.equal((await site.ok("template.read", { project }, owner)).items.length, 2, "Saving a draft publishes nothing");
    const sneaky = { ...mine, privacy: { ...mine.privacy, access: [{ role: "clerk", may: ["setup", "comparisons"] }] } }; assert.match((await site.send("draft.save", { project, template: sneaky, revision: 1, base: "1.1.0" }, clerk)).body.error, /Only a project owner/); assert.equal((await site.ok("draft.save", { project, template: { ...mine, items: [{ id: "x" }] }, revision: 1, base: "1.1.0" }, clerk)).problems.length, 1); await site.ok("draft.save", { project, template: mine, revision: 2, base: "1.1.0" }, clerk);
    assert.equal((await site.send("draft.publish", { project, revision: 2, version: "1.2.0" }, owner)).status, 409); await site.ok("draft.publish", { project, revision: 3, version: "1.2.0" }, owner); assert.equal((await site.ok("draft.read", { project }, owner)).revision, 0);
    await site.ok("version.use", { project, version: "1.1.0" }, owner); assert.equal((await site.ok("template.read", { project }, owner)).items.length, 2); await site.ok("draft.save", { project, template: d.template, revision: 0, base: "1.1.0" }, owner); assert.match((await site.send("draft.publish", { project, revision: 1, version: "1.2.0" }, owner)).body.error, /already has a version|must be higher/);
    const list = await site.ok("version.list", { project }, owner); assert.deepEqual(list.map((v: { version: string; now: number }) => [v.version, v.now]), [["1.2.0", 0], ["1.1.0", 1], ["1.0.0", 0]]);
    const saved = await site.ok("layout.save", { project, version: "1.1.0", layouts: [{ id: "a", label: "All", cards: [{ id: "c", type: "coverage" }] }] }, owner); assert.equal(saved.version, "1.2.1"); assert.equal((await site.send("layout.save", { project, version: "1.2.1", layouts: [{ id: "a", label: "All", cards: [{ id: "c", type: "poem" }] }] }, owner)).status, 422);
  },
  // What a separate reviewer found in steps 2 and 3.
  "A link somebody kept opens nothing once the person signed in, sent, or was removed": async (db, raw) => {
    const { site, owner, project, collection } = await start(db, raw), walker = await join(site, owner, project, "walker", { role: "walker" }, false), person = await accountOf(site, walker), { key } = await site.ok("pass.make", { collection, perspective: "own", person }, owner);
    const { form } = await site.ok("seat.begin", { collection, perspective: "own" }, walker); await site.ok("form.save", { form, revision: 1, answers: { lead: "1" }, notes: { lead: "SECRET" } }, walker); assert.equal((await site.send("pass.start", { key })).status, 422); await site.ok("form.send", { form, revision: 2 }, walker); assert.equal((await site.send("pass.start", { key })).status, 422);
    const two = (await site.ok("collection.open", { project, label: "Two" }, owner)).collection, kept = await site.ok("pass.make", { collection: two, perspective: "own", person }, owner), device = (await site.ok("pass.start", { key: kept.key })).key, mine = (await site.ok("form.mine", { project }, walker))[0].form;
    await site.ok("form.save", { form: mine, revision: (await site.ok("form.read", { form: mine }, walker)).revision, answers: { lead: "2" }, notes: { lead: "SECRET" } }, walker); assert.equal((await site.send("form.read", { key: device })).status, 404, "Opening it with the account shuts out whoever started with the link");
    const three = (await site.ok("collection.open", { project, label: "Three" }, owner)).collection, last = await site.ok("pass.make", { collection: three, perspective: "own", person }, owner), held = (await site.ok("pass.start", { key: last.key })).key; await site.ok("member.remove", { project, account: person }, owner); assert.equal((await site.send("form.read", { key: held })).status, 404);
  },
  "Several observers: nobody sees another view before giving their own": async (db, raw) => {
    const { site, owner, project, collection, pass } = await start(db, raw, kennel({}, { severalObservers: { allowed: true, combine: "keep-separate" } })), boss = await join(site, owner, project, "boss", { role: "boss", reach: "all" }), one = await pass("seen", "First"), own = await pass("own", "Maria"); await site.ok("seat.give", { collection, perspective: "seen", account: await accountOf(site, boss) }, owner);
    await send(site, (await site.ok("pass.start", { key: one.key })).key, { lead: "1" }, { lead: "SECRET one" }); const b = (await site.ok("pass.start", { key: own.key })).key; await site.ok("form.help", { key: b, item: "lead", type: "gear", request: "SECRET help" }); await send(site, b, { lead: "4" }, { lead: "SECRET own" });
    for (const step of ["asked", "started"]) { const r = await site.ok("comparison.read", { collection }, boss); assert.deepEqual([r.status, r.urgent], ["waiting", false], step); assert(!/SECRET/.test(JSON.stringify([r, await site.ok("request.list", { project }, boss)]))); if (step === "asked") await site.ok("seat.begin", { collection, perspective: "seen" }, boss); }
    const [f] = await site.ok("form.mine", { project }, boss); await site.ok("form.send", { form: f.form, revision: (await site.ok("form.save", { form: f.form, revision: 1, answers: { lead: "3" } }, boss)).revision }, boss); assert.equal((await site.ok("comparison.read", { collection }, boss)).status, "compared"); assert.equal((await site.ok("request.list", { project }, boss)).length, 1);
  },
  "A picture code made before the person got an account opens nothing after": async (db, raw) => {
    const { site, owner, project, pass } = await start(db, raw), { key, person } = await pass("own", "Maria"), device = (await site.ok("pass.start", { key })).key, { move } = await site.ok("form.move", { key: device }), invite = await site.ok("member.invite", { project, email: "maria@example.com", role: "walker", person }, owner);
    await site.ok("invitation.accept", { key: invite.key, name: "Maria", password: "only-for-these-tests" }); assert.equal((await site.send("form.arrive", { move })).status, 404); assert.equal((await site.send("form.read", { key: device })).status, 404);
  },
  "A new link made at the very moment the person starts never shows what they wrote": async (db, raw) => {
    for (let n = 0; n < 6; n++) {
      const { site, owner, collection, pass } = n ? again! : (again = await start(db, raw, kennel({}, { severalObservers: { allowed: true, combine: "keep-separate" } }))), { key, person } = await pass("seen", `Bo ${n}`);
      const [begun, renewed] = await Promise.all([site.send("pass.start", { key }).then(async r => { if (r.status === 200) await site.send("form.save", { key: r.body.key, revision: 1, answers: { lead: "1" }, notes: { lead: "SECRET" } }); return r; }), site.send("pass.renew", { collection, perspective: "seen", person }, owner)]);
      if (renewed.status !== 200) continue; const next = await site.send("pass.start", { key: renewed.body.key }); assert.equal(next.status, 200, JSON.stringify(next.body)); if (begun.status === 200) assert.equal((await site.send("form.read", { key: begun.body.key })).status, 404); assert(!/SECRET/.test(JSON.stringify(await site.ok("form.read", { key: next.body.key }))));
    }
  },
  "Someone who may only see totals gets no names and no counts of a round": async (db, raw) => {
    const w = await crewSite(db, raw); await w.finish("1", w.climber); const list = await w.site.ok("collection.list", { project: w.project }, w.chief); assert.deepEqual([list[0].label, list[0].subject, list[0].sent, list[0].people], [null, null, null, []]);
  },
  "The side that chooses the part has to choose, and the other side waits for it": async (db, raw) => {
    const { site, owner, project, collection, pass } = await start(db, raw, kennel({}, { scopeSetBy: "seen", scopeShownTo: ["own"] })), one = await pass("seen", "Bo"), two = await pass("own", "Maria"); assert.match((await site.send("pass.start", { key: two.key })).body.error, /chooses first/); assert.match((await site.send("pass.start", { key: one.key })).body.error, /Choose which part/);
    const a = (await site.ok("pass.start", { key: one.key, scope: "short" })).key; assert(a); assert.equal((await site.ok("form.read", { key: (await site.ok("pass.start", { key: two.key })).key })).scope, "short");
    const walker = await join(site, owner, project, "boss", { role: "boss" }); assert.deepEqual((await site.ok("project.read", { project }, walker)).kit.collection.scopeSetBy, "seen"); void collection;
  },
  "Limits: long notes, many requests, and requests this project doesn't take": async (db, raw) => {
    const { site, owner, project, pass } = await start(db, raw), key = (await site.ok("pass.start", { key: (await pass("own", "Maria")).key })).key, boss = (await site.ok("pass.start", { key: (await pass("seen", "Bo")).key })).key; assert.match((await site.send("form.save", { key, revision: 1, answers: {}, notes: { lead: "x".repeat(20001) } })).body.error, /longer than/);
    const ask = (k: string, type = "gear") => site.send("form.help", { key: k, item: "lead", type, request: "r" }); assert.equal((await ask(key, "money")).status, 422); assert.equal((await ask(boss)).status, 422); for (let n = 0; n < 30; n++) assert.equal((await ask(key)).status, 200); assert.equal((await ask(key)).status, 422);
    const lead = await pass("seen", "x").catch(() => null); assert.equal(lead, null); assert.equal((await site.ok("collection.list", { project }, owner))[0].asked, 0);
  },
  // What a separate reviewer found in steps 4 and 5.
  "Counts and team reports use the same people, so one can't be subtracted from the other": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), yes = { id: "yn", options: [{ value: "y", label: "Y" }, { value: "n", label: "N" }] }, base = shifts(), template = shifts({ scales: [...base.scales!, yes], items: [...base.items!, { id: "tea", text: "Tea?", type: "choice", scale: "yn" }] }), { project } = await site.ok("project.create", { name: "S", template }, owner);
    const round = async (list: [string, object][]) => { const { collection } = await site.ok("collection.open", { project, label: "R" }, owner), links: Record<string, string> = {}; for (const [role, answers] of list) { links[role] ??= (await site.ok("link.make", { collection, role }, owner)).key; const { key } = await site.ok("form.begin", { link: links[role] }); await site.ok("form.send", { key, revision: (await site.ok("form.save", { key, revision: 1, answers })).revision }); } await site.ok("collection.release", { collection }, owner); return [await site.ok("teams.read", { collection }, owner), await site.ok("answers.read", { collection }, owner)]; };
    for (const x of ["1", "4"]) { const [teams, answers] = await round([["head", { x: "4", y: "4", tea: "y" }], ["hand", { x, y: x, tea: "n" }]]); assert.equal(teams.facts.hidden, 1); assert.deepEqual([answers.facts.columns, answers.facts.items.map((i: { everyone: unknown }) => i.everyone)], [[], [null]], "One hand and one head: nothing about the hand"); }
    const [teams, answers] = await round([["head", { x: "4", y: "4", tea: "y" }], ["hand", { x: "1", y: "2", tea: "y" }], ["hand", { x: "3", y: "1", tea: "n" }], ["hand", { x: "1", tea: "y" }]]); assert.deepEqual([teams.facts.columns[1].count, answers.facts.columns[0].count, answers.facts.items.map((i: { id: string }) => i.id)], [2, 2, ["tea"]], "An unfinished form counts in neither, and what has points shows only in the reports");
    const many = { schema: "pact-template/0.3", id: "m", version: "1.0.0", privacy: { minGroup: 3 }, scales: [{ id: "s", options: ["steal", "drink"].map(v => ({ value: v, label: v })) }], items: [{ id: "did", text: "Did", type: "many", scale: "s" }] } as Template, said = (...l: string[][]) => answerFacts(many, l.map((did, n): Response => ({ role: "", date: `2026-01-1${n}`, answers: { did } as never }))).items[0]!.everyone; assert.deepEqual([said(["steal"], ["steal", "drink"], ["steal"]), said(["steal", "drink"], ["drink", "steal"], ["steal", "drink"])], [null, null]); assert(said(["steal"], ["drink"], ["steal"])); void teamFacts;
  },
  "A comparison holds only its two sides, and only the questions it shows": async (db, raw) => {
    const kit = kennel(); kit.organization!.roles!.push({ id: "vet", label: "Vet", givesName: true }); kit.organization!.perspectives!.push({ id: "vet", label: "Vet's view", role: "vet" }); kit.items!.push({ id: "private", text: "Private", type: "text", shared: false, perspectives: ["seen"] }); const { site, owner, collection, pass } = await start(db, raw, kit);
    for (const [side, answers] of [["seen", { lead: "2", private: "SECRET boss" }], ["own", { lead: "3" }], ["vet", { lead: "1" }]] as const) await send(site, (await site.ok("pass.start", { key: (await pass(side, side)).key })).key, answers, { lead: side === "vet" ? "SECRET vet" : "note" }); await site.ok("collection.release", { collection }, owner); const r = await site.ok("comparison.read", { collection }, owner); assert(!/SECRET/.test(JSON.stringify(r))); assert.deepEqual(r.forms.map((f: { perspective: string }) => f.perspective), ["seen", "own"]);
  },
  "Publishing: an old page can't put the project back, and arranging a dashboard hides nobody's change": async (db, raw) => {
    const { site, owner, project } = await start(db, raw), old = await site.ok("draft.read", { project }, owner), more = (t: Template, id: string) => ({ ...t, items: [...t.items!, { id, text: id, type: "rating" }] }); await site.ok("draft.save", { project, template: more(old.template, "a"), revision: 0, base: "1.0.0" }, owner); await site.ok("draft.publish", { project, revision: 1, version: "1.1.0" }, owner);
    assert.equal((await site.send("draft.save", { project, template: more(old.template, "b"), revision: 0, base: "1.0.0" }, owner)).status, 409); const now = await site.ok("draft.read", { project }, owner); await site.ok("draft.save", { project, template: more(now.template, "b"), revision: 0, base: "1.1.0" }, owner);
    await site.ok("template.publish", { project, template: { ...more(now.template, "c"), version: "1.2.0" } }, owner); await site.ok("layout.save", { project, version: "1.2.0", layouts: [] }, owner); const d = await site.ok("draft.read", { project }, owner); assert.equal(d.base, "1.1.0"); assert.equal((await site.send("draft.publish", { project, revision: d.revision, version: "1.3.0" }, owner)).status, 422);
    let deep: object = {}; for (let n = 0; n < 20000; n++) deep = { a: deep }; const text = `{"project":"${project}","revision":0,"base":"1.1.0","template":${"{\"a\":".repeat(20000)}1${"}".repeat(20000)}}`; assert.equal((await site.send("draft.save", text as never, owner)).status, 422); void deep;
  },
  "Someone who may only change settings can't switch sign-in off, or let more people rate": async (db, raw) => {
    const kit = kennel({}, { invitation: { requireSignIn: true } }); kit.organization!.roles!.push({ id: "clerk", label: "Clerk", givesName: true }); kit.privacy!.access!.push({ role: "clerk", may: ["setup"] }); const { site, owner, project } = await start(db, raw, kit), clerk = await join(site, owner, project, "clerk", { role: "clerk", reach: "all" }), save = (more: object) => site.send("draft.save", { project, template: { ...kit, ...more }, revision: 0, base: "1.0.0" }, clerk);
    for (const more of [{ collection: { ...kit.collection, invitation: {} } }, { collection: { ...kit.collection, severalObservers: { allowed: true } } }, { items: kit.items!.map(i => ({ ...i, shared: false })) }]) assert.match((await save(more)).body.error, /Only a project owner/); assert.equal((await save({ items: [...kit.items!, { id: "x", text: "X", type: "rating" }] })).status, 200);
  },
  "A shared form link can be closed, and says so": async (db, raw) => {
    const site = await open(db, raw), owner = await keeper(site), { project } = await site.ok("project.create", { name: "Box", template: { schema: "pact-template/0.3", id: "box", version: "1.0.0", identity: { name: "Idea box" }, privacy: { anonymous: true, minGroup: 3 }, items: [{ id: "say", text: "Say", type: "text" }] } }, owner), { collection } = await site.ok("collection.open", { project, label: "May" }, owner), { key: link } = await site.ok("link.make", { collection }, owner);
    const look = await site.ok("link.look", { link }); assert.deepEqual([look.state, look.anonymous, look.minGroup, look.questions, look.named], ["open", true, 3, 1, false]); const [l] = await site.ok("link.list", { collection }, owner); assert(!JSON.stringify(l).includes(link)); await site.ok("link.close", { collection, link: l.link }, owner); assert.deepEqual(await site.ok("link.look", { link }), { state: "closed" }); assert.equal((await site.send("form.begin", { link })).status, 404);
  },
};

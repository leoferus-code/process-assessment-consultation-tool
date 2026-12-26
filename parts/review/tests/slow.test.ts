// When another part takes too long, nothing here shows a smaller number, or an empty list, without a word.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PartFiles, PartServer } from "../../../server/src/part.ts";
import { allParts } from "../../../server/src/parts.ts";
import { whenHere } from "../../../server/tests/needs.ts";
import { withCrew } from "../../../server/tests/who.ts";

const quiet = console.error; before(() => { console.error = () => {}; }); after(() => { console.error = quiet; });
// The same parts, but one of them needs far too long for one question.
const slowly = (id: string, name: string): PartFiles => ({ about: allParts.about, server: { ...allParts.server, [id]: async () => { const s = (await allParts.server[id]!()).default as PartServer; return { default: { ...s, open: async (b: Parameters<PartServer["open"]>[0]) => { const o = await s.open(b); return { ...o, gives: { ...o.gives, [name]: () => new Promise(() => {}) } }; } } }; } } });
const HURRY = { start: 60_000, run: 4000, most: 300, ask: 300 };

test("the plan is too slow: every page says so, nothing is saved, and a calendar keeps what it has", whenHere("two-sides", "plan", "followup", "calendar", "coaching"), () => withCrew(async w => {
  const { site, project } = w, p = { project }, c = { collection: w.done }, { plan } = await site.ok("plan.start", { ...p, name: "P", zone: "UTC", day: "2026-03-01", ...c }, w.lead), { tasks: [task] } = await site.ok("plan.add", { ...p, plan, tasks: [{ text: "Try it", status: "completed", order: 1, origin: { from: "own" }, owner: { person: w.who.climber }, when: { day: "2026-03-05" } }] }, w.lead), t = { ...p, task };
  const mark = (await site.ok("coaching.talk", c, w.climber)).mark; await site.ok("calendar.took", t, w.climber); const { address } = await site.ok("calendar.link", {}, w.climber), again = async (name: string) => site.again({ files: slowly("plan", name), patience: HURRY });
  const followed = await again("plan.followed"); for (const [name, more] of [["followup.list", {}], ["followup.read", { task }], ["followup.check", { task, met: 1, of: 2 }]] as const) { const r = await followed.send(name, { ...p, ...more }, w.lead); assert.equal(r.status, 422, name); assert.match(r.body.error, /took too long/); }
  const queue = await (await again("plan.followed")).ok("review.queue", p, w.lead); assert.equal(queue.slow.length, 1);
  const talk = await again("plan.forRound"), told = await talk.ok("coaching.talk", c, w.climber); assert.equal(told.slow.length, 1); assert.equal((await talk.send("coaching.end", { ...c, ending: "accept", mark }, w.climber)).status, 422); assert.equal((await w.db.all("SELECT 1 FROM coaching_endings")).length, 0); assert.equal((await talk.ok("review.queue", p, w.lead)).slow.length, 1);
  const one = await again("plan.task"); assert.equal((await one.send("calendar.look", t, w.climber)).status, 422); assert.equal((await one.ok("calendar.changed", p, w.climber))[0].slow.length > 0, true); assert.deepEqual(await site.ok("calendar.changed", p, w.climber), []);
  assert.equal((await (await again("plan.owned")).door(new Request(address))).status, 503); assert.equal((await site.door(new Request(address))).status, 200); assert.equal((await w.db.all("SELECT 1 FROM followup_checks")).length, 0);
}));
test("totals and requests that come back: too slow is said, and the earlier words stay", whenHere("plan", "followup", "requests"), () => withCrew(async w => {
  const { site, project } = w, p = { project }, { plan } = await site.ok("plan.start", { ...p, name: "P", zone: "UTC", day: "2026-03-01" }, w.owner), people = ((await site.ok("plan.read", { ...p, plan }, w.owner)).people as { id: string }[]); await site.ok("plan.add", { ...p, plan, tasks: people.map(x => ({ text: "T", status: "completed", order: 1, origin: { from: "own" }, owner: { person: x.id } })) }, w.owner);
  const was = await site.ok("review.leaders", p, w.chief); assert.equal(was.view.done, "most"); await w.db.batch([{ sql: "UPDATE review_months SET taken = '2020-01-31'" }]);
  for (const [id, name] of [["plan", "plan.work"], ["followup", "followup.improved"]] as const) { const now = await (await site.again({ files: slowly(id, name), patience: HURRY })).ok("review.leaders", p, w.chief); assert.deepEqual([now.view, now.taken, now.still, now.slow.length], [was.view, "2020-01-31", false, 1], name); }
  const kit = await site.ok("template.read", p, w.owner); await site.ok("template.publish", { ...p, wordingConfirmed: true, template: { ...kit, version: "2.0.0", collection: { ...kit.collection, supportRequests: { enabled: true, from: ["own"], types: ["gear"] } } } }, w.owner);
  assert.equal((await (await site.again({ files: slowly("requests", "requests.read"), patience: HURRY })).ok("review.repeats", p, w.owner)).slow.length, 1); assert.deepEqual((await site.ok("review.leaders", p, w.chief)).slow, []);
}));
test("the finding behind a task is too slow: the page says so, and the link isn't dropped", whenHere("two-sides", "plan", "findings", "followup"), () => withCrew(async w => {
  const { site, project } = w, p = { project }, c = { collection: w.done }, { plan } = await site.ok("plan.start", { ...p, name: "P", zone: "UTC", day: "2026-03-01", ...c }, w.lead), { finding } = await site.ok("findings.save", { ...c, observation: "Wet ropes", next: "" }, w.lead), add = { ...p, plan, tasks: [{ text: "Mine", status: "completed", order: 1, origin: { from: "own" }, findings: [finding] }] };
  const keep = await site.again({ files: slowly("findings", "findings.keep"), patience: HURRY }), r = await keep.send("plan.add", add, w.lead); assert.equal(r.status, 422); assert.match(r.body.error, /took too long/); assert.equal((await site.ok("plan.read", { ...p, plan }, w.lead)).tasks.length, 0);
  const { tasks: [task] } = await site.ok("plan.add", add, w.lead), one = await site.again({ files: slowly("findings", "findings.one"), patience: HURRY }); assert.equal((await one.ok("plan.finding", { ...p, finding }, w.lead)).slow.length, 1); assert.equal((await one.ok("followup.read", { ...p, task }, w.lead)).slow.length, 1);
}));

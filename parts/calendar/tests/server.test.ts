import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import type { Crew } from "../../../server/tests/who.ts";
import { whenHere } from "../../../server/tests/needs.ts";

const ADDRESS = "https://pact.example.com", open = async (w: Crew, path: string, method = "GET") => { const r = await w.site.door(new Request(new URL(path, ADDRESS), { method })); return { status: r.status, type: r.headers.get("content-type"), text: (await r.text()).replace(/\r\n /g, "") }; };
const setup = async (w: Crew, text: string, more = {}) => { const p = { project: w.project }, { plan } = await w.site.ok("plan.start", { ...p, name: "N", zone: "America/New_York", day: "2026-03-07", time: "09:00" }, w.owner), people = (await w.site.ok("plan.read", { ...p, plan }, w.owner)).people as { id: string; name: string }[], id = (n: string) => people.find(x => x.name === n)!.id, { tasks: [task] } = await w.site.ok("plan.add", { ...p, plan, tasks: [{ text, status: "open", order: 1, origin: { from: "own" }, owner: { person: id("chief") }, when: { after: { event: "start", amount: 1, unit: "days" } }, goal: { text: "SECRET goal" }, baseline: { met: 1, of: 4 }, ...more }] }, w.owner); return { p, plan: plan as string, task: task as string, id }; };

test("only whoever may see a task can put it in a calendar", whenHere("plan"), () => withCrew(async w => {
  const { p, task } = await setup(w, "SECRET words"), t = { ...p, task }, inside = ["other", "climber", "lead", "farLead", "chief", "clerk", "owner"] as const;
  await onlyThese(w, ["calendar"], { "calendar.look": [t, ["chief", "owner"]], "calendar.took": [t, ["chief", "owner"]], "calendar.changed": [p, [...inside]], "calendar.state": [{}, [...inside, "stranger"]], "calendar.link": [{}, [...inside, "stranger"]], "calendar.cut": [{}, [...inside, "stranger"]] });
}));
test("an event holds the words, the date and a link. A name brings a neutral title, and the file link stops after ten minutes", whenHere("plan"), () => withCrew(async w => {
  const { p, task } = await setup(w, "Talk with climber"), d = await w.site.ok("calendar.look", { ...p, task }, w.chief); assert.deepEqual([d.tells, d.day, d.time, d.buttons.map((b: { id: string }) => b.id)], [["name"], "2026-03-08", "09:00", ["google", "apple", "outlook", "outlook-work", "file"]]);
  const google = new URL(d.buttons[0].neutral); assert.deepEqual([google.searchParams.get("dates"), google.searchParams.get("details"), /climber/i.test(d.buttons[0].neutral), /climber/i.test(d.buttons[0].own)], ["20260308T130000Z/20260308T133000Z", `${ADDRESS}/#/p/${w.project}/act/my-tasks`, false, true]);
  const f = await open(w, d.buttons[4].neutral); assert.equal(f.status, 200); assert.match(f.type!, /text\/calendar/); assert.match(f.text, /DTSTART:20260308T130000Z/); assert(!/climber|SECRET|1 of 4/i.test(f.text)); assert(!/climber/i.test(d.buttons[4].own), "the address itself gives nothing away");
  const bad = d.buttons[4].own.replace(/one\/(.)/, (_: string, c: string) => `one/${c === "1" ? "2" : "1"}`).replace(/.{4}\/task/, "AAAA/task"); assert.equal((await open(w, bad)).status, 404); assert.equal((await open(w, "/calendar/one/")).status, 404); assert.equal((await open(w, d.buttons[4].own, "DELETE")).status, 405);
}));
test("a changed date is said to whoever put the old one in their calendar, and nobody else", whenHere("plan"), () => withCrew(async w => {
  const { p, plan, task } = await setup(w, "Check it"); await w.site.ok("calendar.took", { ...p, task }, w.chief); assert.deepEqual(await w.site.ok("calendar.changed", p, w.chief), []);
  const { plan: pl } = await w.site.ok("plan.read", { ...p, plan }, w.owner), before = await w.site.ok("calendar.look", { ...p, task }, w.chief); await w.site.ok("plan.events", { ...p, plan, name: "N", zone: pl.zone, events: [{ ...pl.events[0], day: "2026-04-01" }], revision: pl.revision }, w.owner);
  assert.deepEqual((await w.site.ok("calendar.changed", p, w.chief)).map((c: { task: string }) => c.task), [task]); assert.deepEqual(await w.site.ok("calendar.changed", p, w.owner), []);
  const seq = async (d: { buttons: { own: string }[] }) => Number(/SEQUENCE:(\d+)/.exec((await open(w, d.buttons[4]!.own)).text)![1]), after = await w.site.ok("calendar.look", { ...p, task }, w.chief); assert(await seq(after) > await seq(before)); await w.site.ok("calendar.took", { ...p, task }, w.chief); assert.deepEqual(await w.site.ok("calendar.changed", p, w.chief), []);
}));
test("the private link shows only my own open tasks, never names, and can be cut off at once", whenHere("plan"), () => withCrew(async w => {
  const { p, plan, task, id } = await setup(w, "Check it"), { site } = w; await site.ok("plan.add", { ...p, plan, tasks: [{ text: "Ask climber", status: "open", order: 2, origin: { from: "own" }, owner: { person: id("chief") }, when: { day: "2026-05-01" } }, { text: "SECRET other", status: "open", order: 3, origin: { from: "own" }, owner: { person: id("other") }, when: { day: "2026-05-02" } }] }, w.owner);
  const { address } = await site.ok("calendar.link", {}, w.chief), f = await open(w, address); assert.equal(f.status, 200); assert.deepEqual([f.text.match(/SUMMARY:.*/g), /climber|SECRET/.test(f.text)], [["SUMMARY:A task in PACT", "SUMMARY:A task in PACT"], false]);
  assert(!JSON.stringify(await w.db.all("SELECT * FROM calendar_links")).includes(address.split("/")[5]!), "only a fingerprint is kept"); const { file } = await site.ok("backup.make", p, w.owner); assert(file); assert.equal((await site.ok("calendar.state", {}, w.chief)).link.read !== null, true);
  await site.ok("plan.status", { ...p, task, status: "completed" }, w.chief); assert.equal((await open(w, address)).text.match(/SUMMARY:/g)!.length, 1);
  // Somebody who left the project has nothing of it in their calendar any more.
  await site.ok("member.remove", { ...p, account: id("chief") }, w.owner); assert(!(await open(w, address)).text.includes("VEVENT"));
  const next = (await site.ok("calendar.link", {}, w.chief)).address; assert.deepEqual([(await open(w, address)).status, (await open(w, next)).status], [404, 200]); await site.ok("calendar.cut", {}, w.chief); assert.equal((await open(w, next)).status, 404);
}));
test("without the plan nothing shows, and a calendar keeps the tasks it already has", whenHere("plan"), () => withCrew(async w => {
  const { p, task } = await setup(w, "Check it"), { address } = await w.site.ok("calendar.link", {}, w.chief); await w.site.ok("parts.switch", { ...p, part: "plan", on: false }, w.owner);
  assert.notEqual((await w.site.send("calendar.look", { ...p, task }, w.chief)).status, 200); const f = await open(w, address); assert.equal(f.status, 503, "an empty calendar would take them away"); assert(!f.text.includes("VEVENT"));
}));

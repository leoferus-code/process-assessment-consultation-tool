import assert from "node:assert/strict";
import { test } from "node:test";
import type { Database } from "../../../server/src/ports.ts";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import type { Crew } from "../../../server/tests/who.ts";
import { whenHere } from "../../../server/tests/needs.ts";

const start = async (w: Crew) => { const p = { project: w.project }, { plan } = await w.site.ok("plan.start", { ...p, name: "SECRET plan", zone: "UTC", day: "2026-03-07" }, w.owner); return { p, plan: plan as string }; };
const tasks = (w: Crew, plan: string, names: string[], more = {}) => w.site.ok("plan.add", { project: w.project, plan, tasks: names.map((n, k) => ({ text: `SECRET ${n}`, status: "open", order: k + 1, origin: { from: "own" }, owner: { name: n }, when: { day: "2026-01-02" }, ...more })) }, w.owner) as Promise<{ tasks: string[] }>;

test("the list is for those who see results or make plans. Totals are for those who may see totals", () => withCrew(async w => {
  const p = { project: w.project }; await onlyThese(w, ["review"], { "review.queue": [p, ["lead", "farLead", "owner"]], "review.leaders": [p, ["chief", "owner"]], "review.repeats": [p, ["lead", "farLead", "owner"]] });
}));
test("one list from every part, the most urgent first, and only what this person may open", whenHere("two-sides", "coaching", "findings", "plan", "followup"), () => withCrew(async w => {
  const { plan } = await start(w), { site } = w, p = { project: w.project }; await tasks(w, plan, ["late one"]); await site.ok("findings.save", { collection: w.done, observation: "Wet ropes", next: "Dry them" }, w.lead); const next = await w.round(); await w.fill(w.lead, next, "seen", "1"); await w.fill(w.climber, next, "own", "4");
  const own = (await site.ok("review.queue", p, w.owner)).lines.map((l: { reasons: string[] }) => l.reasons[0]), lead = (await site.ok("review.queue", p, w.lead)).lines; assert.deepEqual(own, ["urgent", "late", "talk", "no-source"]); assert.deepEqual(lead[0].reasons, ["urgent", "release"]); assert(!JSON.stringify(lead).includes("late one")); assert.deepEqual((await site.ok("review.queue", p, w.farLead)).lines, []);
  // A part that is switched off only means fewer lines.
  await site.ok("parts.switch", { ...p, part: "plan", on: false }, w.owner); assert.deepEqual((await site.ok("review.queue", p, w.owner)).lines.map((l: { reasons: string[] }) => l.reasons[0]), ["urgent", "talk", "no-source"]);
}));
const lastMonth = (w: { db: Database }) => w.db.batch([{ sql: "UPDATE review_months SET taken = '2020-01-31'" }]);
test("someone who may only see totals reaches no name, task, date or single person, whatever they ask", whenHere("plan", "followup", "calendar", "two-sides", "coaching"), () => withCrew(async w => {
  const { plan } = await start(w), { site } = w, p = { project: w.project }, people = ((await site.ok("plan.read", { ...p, plan }, w.owner)).people as { id: string; name: string }[]).filter(x => x.name !== "Keeper"), see = async () => (await site.ok("review.leaders", p, w.chief)) as { view: { done: string; better: string } | null; taken: string | null; still: boolean }; assert.equal(people.length, 6);
  const give = (list: typeof people) => site.ok("plan.add", { ...p, plan, tasks: list.map(x => ({ text: `SECRET ${x.name}`, status: "open", order: 1, origin: { from: "own" }, owner: { person: x.id }, when: { day: "2026-01-02" }, baseline: { met: 1, of: 4 }, measure: { id: "m", text: "m" } })) }, w.owner) as Promise<{ tasks: string[] }>, done = (task: string) => site.ok("plan.status", { ...p, task, status: "completed" }, w.owner);
  // Five people are too few. A name somebody typed is nobody, however often it is typed.
  const { tasks: ids } = await give(people.slice(0, 5)); await tasks(w, plan, ["Ann", "Ann A.", "ann (Crew)", "Bo", "Cy"]); assert.deepEqual(await see(), { view: null, taken: null, still: false, slow: [] }); ids.push(...(await give(people.slice(5))).tasks); for (const n of [0, 1, 2, 3]) await done(ids[n]!);
  const one = await see(); assert.deepEqual(one.view, { done: "most", better: "few" });
  // Whatever happens in between, the page stays the same until the next month. So that it stays the same says nothing.
  for (const n of [0, 1, 2, 3]) await site.ok("plan.status", { ...p, task: ids[n], status: "open" }, w.owner); assert.deepEqual(await see(), one); await lastMonth(w); const two = await see(); assert.deepEqual(two.view, { done: "few", better: "few" });
  // Somebody new waits. When one of six leaves, too few are left, so the words stay as they are for good, whatever the others do, and also when the sixth comes back.
  const late = await w.extra("late"), lateId = ((await site.ok("plan.read", { ...p, plan }, w.owner)).people as { id: string; name: string }[]).find(x => x.name === "late")!; assert(late); await give([lateId]); await site.ok("member.remove", { ...p, account: people.find(x => x.name === "climber")!.id }, w.owner); await lastMonth(w); assert.deepEqual([(await see()).view, (await see()).still, two.still], [two.view, true, false]);
  for (const id of ids.slice(1)) await site.send("plan.status", { ...p, task: id, status: "completed" }, w.owner); await lastMonth(w); assert.deepEqual([(await see()).view, (await see()).still], [two.view, true]); await w.db.batch([{ sql: "UPDATE members SET role = 'climber' WHERE account = ?", values: [w.who.climber] }]); assert.deepEqual([(await see()).view, (await see()).still], [two.view, true]); assert.equal((await w.db.all("SELECT 1 FROM review_people")).length, 6);
  assert(!/SECRET|Ann|2026-01-02|"name|\d+%/.test(JSON.stringify([one, two])));
}));
test("nothing else in these parts tells that person more", whenHere("plan", "followup", "calendar", "two-sides", "coaching"), () => withCrew(async w => {
  const { plan } = await start(w), { site } = w, p = { project: w.project }, { tasks: ids } = await tasks(w, plan, ["Ann", "Bo"]);
  assert.deepEqual([(await site.ok("plan.due", p, w.chief)), (await site.ok("plan.list", p, w.chief)).plans, (await site.ok("followup.list", p, w.chief)), (await site.ok("plan.mine", p, w.chief)), (await site.ok("coaching.rounds", p, w.chief)), (await site.ok("calendar.changed", p, w.chief))], [{ own: [], late: [] }, [], [], [], [], []]);
  for (const [name, more] of [["plan.read", { plan }], ["plan.history", { task: ids[0] }], ["followup.read", { task: ids[0] }], ["calendar.look", { task: ids[0] }], ["review.queue", {}], ["review.repeats", {}]] as const) assert.equal((await site.send(name, { ...p, ...more }, w.chief)).status, 404, name);
}));
test("the numbers wait when a part can't answer, and come back with the project", whenHere("plan", "followup"), () => withCrew(async w => {
  const { plan } = await start(w), { site } = w, p = { project: w.project }, people = ((await site.ok("plan.read", { ...p, plan }, w.owner)).people as { id: string; name: string }[]).filter(x => x.name !== "Keeper"); await site.ok("plan.add", { ...p, plan, tasks: people.map(x => ({ text: "T", status: "completed", order: 1, origin: { from: "own" }, owner: { person: x.id } })) }, w.owner); const see = () => site.ok("review.leaders", p, w.chief), one = await see(); assert.equal(one.view.done, "most");
  await lastMonth(w); await site.ok("parts.switch", { ...p, part: "followup", on: false }, w.owner); assert.deepEqual((await see()).view, one.view, "it never says that nobody got better, only because nobody can tell"); const { file } = await site.ok("backup.make", p, w.owner); await site.ok("project.erase", { ...p, typeTheName: "Crew" }, w.owner); assert.equal((await w.db.all("SELECT 1 FROM review_people UNION ALL SELECT 1 FROM review_months")).length, 0); await site.ok("backup.restore", { file }, w.owner); assert.equal((await w.db.all("SELECT 1 FROM review_people")).length, 6);
  // Two people who open the page in the same second get the same page.
  await site.ok("parts.switch", { ...p, part: "followup", on: true }, w.owner); await lastMonth(w); const [a, b] = await Promise.all([site.ok("review.leaders", p, w.owner), site.ok("review.leaders", p, w.owner)]); assert.deepEqual(a, b);
}));
test("a request that comes back shows to those who may read it, and never moves for anybody else", whenHere("requests", "two-sides"), () => withCrew(async w => {
  const { site } = w, p = { project: w.project }, kit = await site.ok("template.read", p, w.owner); await site.ok("template.publish", { ...p, wordingConfirmed: true, template: { ...kit, version: "2.0.0", collection: { ...kit.collection, supportRequests: { enabled: true, from: ["own"], types: ["gear"] } } } }, w.owner);
  for (const [name, place] of [["a", "North"], ["b", "South"]] as const) { const who = await w.extra(name), { collection } = await site.ok("collection.open", { ...p, label: name, groups: [{ by: "valley", name: place }] }, w.owner); await site.ok("seat.give", { collection, perspective: "seen", account: w.who.lead }, w.owner); await site.ok("seat.give", { collection, perspective: "own", account: (await site.identity.whoIs(new Headers({ cookie: who })))!.id }, w.owner); await w.fill(w.lead, collection, "seen", "1"); const own = await w.fill(who, collection, "own", "4", false); await site.ok("form.help", { form: own, item: "rope", type: "gear", request: "SECRET" }, who); await site.ok("form.send", { form: own, revision: 2 }, who); await site.ok("collection.release", { collection }, w.owner); }
  const { repeats } = await site.ok("review.repeats", p, w.owner); assert.deepEqual(repeats, [{ title: "Rope work", type: "gear", people: 2, places: ["North", "South"] }]); assert.deepEqual((await site.ok("review.repeats", p, w.farLead)).repeats, [], "somebody who reaches neither place reads nothing"); assert(!JSON.stringify(await site.ok("request.list", p, w.owner)).includes("groups"));
}));

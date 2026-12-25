import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyThese, withCrew } from "../../../server/tests/who.ts";
import type { Crew } from "../../../server/tests/who.ts";
import { whenHere } from "../../../server/tests/needs.ts";

const start = async (w: Crew) => { const p = { project: w.project }, { plan } = await w.site.ok("plan.start", { ...p, name: "SECRET plan", zone: "UTC", day: "2026-03-07" }, w.owner); return { p, plan: plan as string }; };
const tasks = (w: Crew, plan: string, names: string[], more = {}) => w.site.ok("plan.add", { project: w.project, plan, tasks: names.map((n, k) => ({ text: `SECRET ${n}`, status: "open", order: k + 1, origin: { from: "own" }, owner: { name: n }, when: { day: "2026-01-02" }, ...more })) }, w.owner) as Promise<{ tasks: string[] }>;

test("the list is for those who see results or make plans. Totals are for those who may see totals", () => withCrew(async w => {
  const p = { project: w.project }; await onlyThese(w, ["review"], { "review.queue": [p, ["lead", "farLead", "owner"]], "review.leaders": [p, ["chief", "owner"]], "review.repeats": [p, ["lead", "farLead", "chief", "owner"]] });
}));
test("one list from every part, the most urgent first, and only what this person may open", whenHere("two-sides", "coaching", "findings", "plan", "followup"), () => withCrew(async w => {
  const { plan } = await start(w), { site } = w, p = { project: w.project }; await tasks(w, plan, ["late one"]); await site.ok("findings.save", { collection: w.done, observation: "Wet ropes", next: "Dry them" }, w.lead); const next = await w.round(); await w.fill(w.lead, next, "seen", "1"); await w.fill(w.climber, next, "own", "4");
  const own = (await site.ok("review.queue", p, w.owner)).lines.map((l: { reasons: string[] }) => l.reasons[0]), lead = (await site.ok("review.queue", p, w.lead)).lines; assert.deepEqual(own, ["urgent", "late", "talk", "no-source"]); assert.deepEqual(lead[0].reasons, ["urgent", "release"]); assert(!JSON.stringify(lead).includes("late one")); assert.deepEqual((await site.ok("review.queue", p, w.farLead)).lines, []);
  // A part that is switched off only means fewer lines.
  await site.ok("parts.switch", { ...p, part: "plan", on: false }, w.owner); assert.deepEqual((await site.ok("review.queue", p, w.owner)).lines.map((l: { reasons: string[] }) => l.reasons[0]), ["urgent", "talk", "no-source"]);
}));
test("someone who may only see totals reaches no name, task, date or single person, whatever they ask", whenHere("plan", "followup", "calendar", "two-sides", "coaching"), () => withCrew(async w => {
  const { plan } = await start(w), { site } = w, p = { project: w.project }, { tasks: ids } = await tasks(w, plan, ["Ann", "Bo", "Cy", "Di", "Ed", "Flo", "Gus", "Hal", "Ida", "Jo"]), see = async () => (await site.ok("review.leaders", p, w.chief)) as { view: { everyone: { finished: number; improved: number; people: number } | null } | null; taken: string | null }, done = (n: number) => site.ok("plan.status", { ...p, task: ids[n], status: "completed" }, w.owner);
  for (const n of [0, 1, 2]) await done(n); const one = await see(); assert.deepEqual(one.view!.everyone, { finished: 30, improved: 0, people: 10 });
  // One, two or three more: the numbers stay, and nothing on the page says that something happened. Otherwise "two changed, and both finished" would be known.
  for (const n of [3, 4, 5]) { await done(n); assert.deepEqual(await see(), one); } await done(6); const two = await see(); assert.deepEqual(two.view!.everyone, { finished: 70, improved: 0, people: 10 }); assert(!/SECRET|Ann|2026-01-02|"name/.test(JSON.stringify([one, two])));
  assert.deepEqual([(await site.ok("plan.due", p, w.chief)), (await site.ok("plan.list", p, w.chief)).plans, (await site.ok("followup.list", p, w.chief)), (await site.ok("plan.mine", p, w.chief)), (await site.ok("coaching.rounds", p, w.chief)), (await site.ok("calendar.changed", p, w.chief))], [{ own: [], late: [] }, [], [], [], [], []]);
  for (const [name, more] of [["plan.read", { plan }], ["plan.history", { task: ids[0] }], ["followup.read", { task: ids[0] }], ["calendar.look", { task: ids[0] }], ["review.queue", {}]] as const) assert.equal((await site.send(name, { ...p, ...more }, w.chief)).status, 404, name);
  // When the part that knows if something helped is off, the earlier numbers stay. It never says that nobody got better.
  await site.ok("parts.switch", { ...p, part: "followup", on: false }, w.owner); await done(7); assert.deepEqual(await see(), two); const { file } = await site.ok("backup.make", p, w.owner), [{ name }] = await w.db.all<{ name: string }>("SELECT name FROM projects WHERE id = ?", [w.project]) as [{ name: string }]; await site.ok("project.erase", { ...p, typeTheName: name }, w.owner); assert.equal((await w.db.all("SELECT 1 FROM review_looks")).length, 0); await site.ok("backup.restore", { file }, w.owner); assert((await w.db.all("SELECT 1 FROM review_looks")).length > 6, "the looks come back with the project");
}));

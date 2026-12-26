// One full case, from a finding to a decision, through all the parts that act on results. It runs on both hosts, so both databases understand every command.
import assert from "node:assert/strict";
import type { Database } from "../src/ports.ts";
import { allParts } from "../src/parts.ts";
import { crewSite } from "./door.ts";

const NEEDS = ["two-sides", "findings", "plan", "calendar", "followup", "coaching", "review"], here = () => NEEDS.every(p => Object.hasOwn(allParts.about, p)); // without one of them, there is no full case to run
async function talk(db: Database, raw: unknown) {
  const w = await crewSite(db, raw), { site } = w, p = { project: w.project }, collection = await w.round(); await w.fill(w.lead, collection, "seen", "1"); await w.fill(w.climber, collection, "own", "4"); await site.ok("collection.release", { collection }, w.lead);
  const { finding } = await site.ok("findings.save", { collection, observation: "The two saw it differently", item: "rope" }, w.lead), { plan } = await site.ok("plan.start", { ...p, name: "Together", zone: "America/New_York", day: "2026-03-07", time: "09:00", collection }, w.lead), people = (await site.ok("plan.read", { ...p, plan }, w.lead)).people as { id: string; name: string }[], climber = people.find(x => x.name === "climber")!.id;
  const { tasks: [task] } = await site.ok("plan.add", { ...p, plan, tasks: [{ text: "Tie it twice", status: "open", order: 1, origin: { from: "own" }, findings: [finding], owner: { person: climber }, when: { after: { event: "start", amount: 1, unit: "days" } }, baseline: { met: 1, of: 4 }, goal: { met: 4, of: 4 }, measure: { id: "m", text: "Knots that hold" } }, { text: "Look at the board", status: "open", order: 2, origin: { from: "own" } }] }, w.climber);
  return { w, site, p, collection, plan: plan as string, task: task as string, t: { ...p, task }, climber };
}
export const cases: Record<string, (db: Database, raw: unknown) => Promise<void>> = {
  "From a finding to a decision: plan, calendar, talk and follow-up, by the two people themselves": async (db, raw) => {
    if (!here()) return;
    const { w, site, p, collection, plan, task, t, climber } = await talk(db, raw), one = async () => (await site.ok("plan.read", { ...p, plan }, w.lead)).tasks[0];
    const a = await one(); assert.deepEqual([a.due, a.findings.length, a.owner], [{ day: "2026-03-08", time: "09:00" }, 1, { person: climber }]);
    await Promise.all([site.ok("plan.save", { ...t, base: a, mine: { ...a, note: "Bring gloves" } }, w.lead), site.ok("plan.save", { ...t, base: a, mine: { ...a, priority: "high" } }, w.climber)]); const b = await one(); assert.deepEqual([b.note, b.priority], ["Bring gloves", "high"]); await site.ok("plan.move", { ...t, after: (await site.ok("plan.read", { ...p, plan }, w.lead)).tasks[1].id }, w.lead); { const { tasks } = await site.ok("plan.read", { ...p, plan }, w.lead), at = (id: string) => tasks.find((x: { id: string }) => x.id === id).order; assert(at(task) > Math.min(...tasks.map((x: { order: number }) => x.order)), "it moved down in the order people give"); }
    const { address } = await site.ok("calendar.link", {}, w.climber), feed = async () => (await site.door(new Request(address))).text(); assert.match(await feed(), /SUMMARY:A task in PACT/); assert.equal((await site.ok("calendar.look", t, w.climber)).buttons.length, 5); await site.ok("calendar.took", t, w.climber); assert.deepEqual(await site.ok("calendar.changed", p, w.climber), []);
    await site.ok("coaching.comment", { collection, text: "It was windy", revision: 0 }, w.climber); await site.ok("coaching.factor", { collection, text: "Wind", on: true }, w.climber); for (const who of [w.lead, w.climber]) { const { mark } = await site.ok("coaching.talk", { collection }, who); await site.ok("coaching.end", { collection, ending: "accept", mark }, who); } assert.equal((await site.ok("coaching.talk", { collection }, w.lead)).standing, "agreed");
    await site.ok("plan.status", { ...t, status: "completed" }, w.climber); assert(!(await feed()).includes("VEVENT")); assert.equal((await site.ok("review.queue", p, w.lead)).lines.find((l: { about: string }) => l.about === `task ${task}`).reasons[0], "check-due");
    const { check } = await site.ok("followup.check", { ...t, met: 4, of: 4, same: true }, w.lead), r = await site.ok("followup.read", t, w.lead); assert.deepEqual([r.answers.done, r.answers.goal, r.answers.change, r.answers.cause, r.answers.numbers.small, r.from !== null], [true, "met", "better", "not-known", true, true]); await site.ok("followup.decide", { ...t, check, decision: "close", reason: "It holds" }, w.climber); assert.equal((await site.ok("followup.read", t, w.lead)).waits, null);
    assert.deepEqual([(await site.ok("review.leaders", p, w.chief)).view, (await site.ok("review.repeats", p, w.lead)).repeats], [null, []]);
    const { file } = await site.ok("backup.make", p, w.owner); await site.ok("project.erase", { ...p, typeTheName: "Crew" }, w.owner); await site.ok("backup.restore", { file }, w.owner); assert.equal((await site.ok("followup.read", t, w.owner)).decided[0].reason, "It holds"); assert.equal((await site.ok("coaching.talk", { collection }, w.owner)).people.find((x: { name: string }) => x.name === "climber").comment.text, "It was windy");
  },
  "Damaged tasks stop only what needs them": async (db, raw) => {
    if (!here()) return;
    const { w, site, p, collection, plan, t } = await talk(db, raw), { address } = await site.ok("calendar.link", {}, w.climber); await site.ok("findings.save", { collection, observation: "Wet", next: "Dry it" }, w.lead); await db.batch([{ sql: "UPDATE plan_tasks SET body = 'not a task'" }]);
    const quiet = console.error; console.error = () => {}; try {
      assert.equal((await site.send("plan.read", { ...p, plan }, w.lead)).status, 503); assert.notEqual((await site.send("calendar.look", t, w.climber)).status, 200); assert.equal((await site.door(new Request(address))).status, 503, "a calendar keeps the tasks it has, instead of losing them all");
      assert.deepEqual((await site.ok("review.queue", p, w.lead)).lines.map((l: { reasons: string[] }) => l.reasons[0]), ["talk", "no-source"]); assert.equal((await site.ok("coaching.talk", { collection }, w.lead)).plan, null); assert((await site.ok("findings.list", { collection }, w.lead)).findings.length > 0); await site.ok("followup.list", p, w.lead); assert.equal((await site.ok("review.leaders", p, w.chief)).view, null); await site.ok("comparison.read", { collection }, w.lead);
    } finally { console.error = quiet; }
  },
};

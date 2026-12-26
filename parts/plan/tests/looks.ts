import type { Looks } from "../../../server/tests/looks.ts";
import { has } from "../../../server/tests/needs.ts";

const task = (text: string, more: object = {}) => ({ text, status: "open", order: 1, origin: { from: "own" }, ...more }), start = { zone: "UTC", day: "2026-03-02" };
export default {
  kit: t => ({ ...t, privacy: { ...t.privacy, access: t.privacy!.access!.map(a => (a.role === "head" ? { ...a, may: [...a.may, "plan:manage"] } : a)) } }), // in the project with scores, somebody beside its owner may make plans
  async fill({ ok, people, who, project, done, made }) {
    const { plan } = await ok("plan.start", { project, name: "SECRET talk plan", ...start, collection: done }, people.lead), { tasks: [one] } = await ok("plan.add", { project, plan, tasks: [task("SECRET task", { owner: { person: who.climber }, when: { day: "2026-01-02" }, note: "SECRET note", ...(made.findings?.finding ? { findings: [made.findings.finding] } : {}) })] }, people.lead);
    const { plan: wide } = await ok("plan.start", { project, name: "SECRET wide plan", ...start }, people.owner); await ok("plan.add", { project, plan: wide, tasks: [task("SECRET late task", { owner: { person: who.climber }, when: { day: "2026-01-03" } }), task("SECRET own task", { owner: { name: "SECRET name" } })] }, people.owner);
    return { plan, wide, task: one };
  },
  reads: ({ project, scored, done, closed, made: { plan: m, findings } }) => [...["plan.list", "plan.mine", "plan.due", "plan.makers"].flatMap((n): [string, object][] => [[n, { project }], [n, { project: scored }]]), ...[m.plan, m.wide].map((plan): [string, object] => ["plan.read", { project, plan }]), ["plan.history", { project, task: m.task }],
    ["plan.blank", { project, zone: "UTC" }], ["plan.blank", { project, zone: "UTC", collection: done }], ["plan.blank", { project: scored, zone: "UTC", collection: closed }], ...(has("findings") ? [["plan.finding", { project, finding: findings.finding }], ["plan.made", { project }], ["plan.made", { project: scored }]] as [string, object][] : [])],
  changes: { "plan.move": "Moves a task up or down", ...(has("findings") ? {} : { "plan.finding": "Without the findings there is nothing to look at", "plan.made": "Without the findings there is nothing to look at" }) },
  damage: ["UPDATE plan_tasks SET body = '{not json'", "UPDATE plan_plans SET events = '['"],
  differ: { "plan.finding": (now, _was, broken) => broken("findings") && now?.finding === null && Array.isArray(now.slow) && now.slow.length <= 1 && Object.keys(now).length === 2 }, // it says that it couldn't ask, or that nobody knows this finding
} satisfies Looks;

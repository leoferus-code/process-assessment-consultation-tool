import type { Looks } from "../../../server/tests/looks.ts";
import { has } from "../../../server/tests/needs.ts";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const PLAN = has("plan"), NOTHING = "Without the plan there is no task, so there is nothing to look at";
export default {
  async fill({ ok, people, who, project, done }) {
    const { plan } = await ok("plan.start", { project, name: "SECRET talk plan", zone: "UTC", day: "2026-03-02", collection: done }, people.lead), { tasks: [task] = [] } = await ok("plan.add", { project, plan, tasks: [{ text: "SECRET finished task", status: "completed", order: 1, origin: { from: "own" }, owner: { person: who.climber }, reviewer: who.lead, measure: { id: "m", text: "SECRET measure" }, baseline: { met: 1, of: 4 } }] }, people.lead); if (!task) return {};
    const { check } = await ok("followup.check", { project, task, met: 3, of: 4, same: true, note: "SECRET note" }, people.lead); await ok("followup.decide", { project, task, check, decision: "continue", reason: "SECRET reason", lookOn: "2099-01-01" }, people.lead); await ok("followup.check", { project, task, met: 4, of: 4, same: true, side: "SECRET side" }, people.lead); return { task };
  },
  reads: ({ project, scored, made: { followup: m } }) => !PLAN ? [] : [["followup.list", { project }], ["followup.list", { project: scored }], ["followup.read", { project, task: m.task ?? "none" }]],
  changes: PLAN ? {} : { "followup.list": NOTHING, "followup.read": NOTHING },
  ...(PLAN ? { damage: ["DROP TRIGGER followup_checks_no_update", "UPDATE followup_checks SET measure = '{not json'"] } : {}),
  leans: ["plan"],
  // Without the plan nobody knows of any task. The finding behind a task may be missing while the part that knows it is broken.
  differ: { "followup.list": (now, _was, broken) => broken("plan") && same(now, []), "followup.read": (now, was, broken) => broken("findings") && now?.from === null && same({ ...now, from: 0, slow: 0 }, { ...was, from: 0, slow: 0 }) },
  no: [/^The plan took too long to answer\. Nothing was changed\. Try again in a moment\.$/],
} satisfies Looks;

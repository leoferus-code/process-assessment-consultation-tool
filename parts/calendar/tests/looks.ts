import type { Looks } from "../../../server/tests/looks.ts";
import { has } from "../../../server/tests/needs.ts";

const START = { name: "SECRET talk plan", zone: "UTC", day: "2026-03-02" }, NOTHING = "Without the plan there is no task, so there is nothing to look at";
export default {
  // Everybody in one talk shares one plan, so this is the plan that the other parts fill too.
  async fill({ ok, people, who, project, done }) {
    const { plan } = await ok("plan.start", { project, ...START, collection: done }, people.lead), { tasks: [task] = [] } = await ok("plan.add", { project, plan, tasks: [{ text: "SECRET visit on Tuesday", status: "open", order: 1, origin: { from: "own" }, owner: { person: who.climber }, when: { day: "2026-01-05" } }] }, people.lead); if (!task) return { path: "/calendar/mine/x/tasks.ics", file: "/calendar/one/x/task.ics" };
    await ok("calendar.took", { project, task }, people.climber); const { tasks } = await ok("plan.read", { project, plan }, people.lead), { due: _d, state: _s, finished: _f, ...t } = tasks.find((x: { id: string }) => x.id === task); await ok("plan.save", { project, task, base: t, mine: { ...t, when: { day: "2026-01-06" } } }, people.lead);
    const { address } = await ok("calendar.link", {}, people.climber), { buttons } = await ok("calendar.look", { project, task }, people.climber); return { task, path: new URL(address).pathname, file: buttons.find((b: { id: string }) => b.id === "file").own };
  },
  reads: ({ project, scored, made: { calendar: m } }) => [["calendar.state", {}], ...(m.task ? [["calendar.look", { project, task: m.task }] as [string, object]] : []), ...(has("plan") ? [project, scored] : []).map((x): [string, object] => ["calendar.changed", { project: x }])],
  doors: ({ made: { calendar: m } }) => [{ path: m.path }, { path: "/calendar/mine/not-a-key/tasks.ics" }, { path: m.file }, { path: "/calendar/one/not-sealed/task.ics" }],
  changes: { "calendar.took": "Remembers which date somebody put in their calendar", ...(has("plan") ? {} : { "calendar.look": NOTHING, "calendar.changed": NOTHING, "GET /calendar/one/*": NOTHING, "GET /calendar/mine/*": NOTHING }) },
  leans: ["plan"],
  // When the plan can't say what the date is now, this may only say that it couldn't look, or leave the line out.
  differ: { "calendar.changed": (now, was, broken) => broken("plan") && Array.isArray(now) && now.length <= was.length && now.every((x: { task: string; at: string; stopped: boolean; slow?: string }) => typeof x.slow === "string" && x.stopped === false && was.some((y: { task: string; at: string }) => y.task === x.task && y.at === x.at)) },
  // The address of the file is sealed anew each time. Only its letters are taken out, and how many there are is still compared. What is in the file is looked at through the door.
  blur: { "calendar.look": b => (Array.isArray(b?.buttons) ? { ...b, buttons: b.buttons.map((x: Record<string, unknown>) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === "string" ? v.replace(/^(\/calendar\/one\/)([\w~.-]+)(?=\/task\.ics$)/, (_, a: string, s: string) => `${a}${s.length} letters`) : v]))) } : b) },
  no: [/^The plan took too long to answer\. Try again in a moment\.$/, /^PACT can't tell right now\. Ask again later\.$/],
} satisfies Looks;

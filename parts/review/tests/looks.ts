import type { Looks } from "../../../server/tests/looks.ts";
import { has } from "../../../server/tests/needs.ts";

interface Line { about: string; title: string; reasons: string[]; since: string | null; due: string | null; opens: string }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), MAKERS = ["findings", "plan", "followup", "coaching", "requests", "two-sides"];
const REPEATS = has("requests") && has("two-sides");
export default {
  // Enough people have a task, so the leaders' words are there.
  async fill({ ok, people, project }) {
    // The same request once more, from another person in another place. So one request comes back.
    const { collection } = await ok("collection.open", { project, label: "SECRET South", groups: [{ by: "valley", name: "South" }] }, people.owner), list = await ok("member.list", { project }, people.owner), id = (name: string) => (list.members ?? list).find((m: { email: string }) => m.email.startsWith(name)).account;
    for (const [perspective, name] of [["seen", "lead"], ["own", "other"]] as const) { await ok("seat.give", { collection, perspective, account: id(name) }, people.owner); const { form } = await ok("seat.begin", { collection, perspective }, people[name]), { revision } = await ok("form.save", { form, revision: 1, answers: { rope: "2", radio: "3" }, notes: { rope: "SECRET why" } }, people[name]); if (perspective === "own") await ok("form.help", { form, item: "rope", type: "gear", request: "SECRET second request" }, people.other); await ok("form.send", { form, revision }, people[name]); }
    await ok("collection.release", { collection }, people.owner);
    const { plan } = await ok("plan.start", { project, name: "SECRET plan for everybody", zone: "UTC", day: "2026-03-02" }, people.owner), { people: all = [] } = await ok("plan.read", { project, plan }, people.owner); if (!all.length) return {};
    await ok("plan.add", { project, plan, tasks: all.filter((x: { account: boolean }) => x.account).map((x: { id: string }, n: number) => ({ text: `SECRET work ${n}`, status: n % 2 ? "completed" : "open", order: n + 1, origin: { from: "own" }, owner: { person: x.id } })) }, people.owner); await ok("review.leaders", { project }, people.chief); return {};
  },
  reads: ({ project, scored }) => ["review.queue", "review.leaders", ...(REPEATS ? ["review.repeats"] : [])].flatMap((n): [string, object][] => [[n, { project }], [n, { project: scored }]]),
  changes: REPEATS ? {} : { "review.repeats": "Without requests nothing can come back, so there is nothing to look at" },
  ...(has("plan") && has("followup") ? { damage: ["DELETE FROM review_people"] } : {}), // without them nothing is saved here
  differ: {
    // The list is put together from other parts. While some are broken, lines and reasons of theirs may be missing. A line that is left says nothing new, and the order stays.
    "review.queue": (now, was, broken) => {
      if (!MAKERS.some(broken) || !Array.isArray(now?.lines) || !now.slow.every((x: unknown) => typeof x === "string") || Object.keys(now).join() !== "lines,slow") return false;
      const at = now.lines.map((l: Line) => was.lines.findIndex((x: Line) => x.about === l.about)), lines = now.lines as Line[];
      if (at.includes(-1) || new Set(at).size !== at.length) return false;
      const whole = lines.map((l, n) => same(l, was.lines[at[n]!])), order = at.filter((_: number, n: number) => whole[n]);
      // A line that lost its most urgent reason may move down, and may open another page. Everything it says was there before, or belongs to a reason that was.
      return order.every((x: number, n: number) => !n || order[n - 1]! < x) && lines.every((l, n) => { const b = was.lines[at[n]!] as Line; return whole[n] || (l.reasons.length > 0 && l.reasons.length < b.reasons.length && same(l.reasons, b.reasons.filter(r => l.reasons.includes(r)))); });
    },
    "review.repeats": (now, was, broken) => broken("requests") && same(now?.repeats, []) && now.slow.length <= 1 && was !== null,
    "review.leaders": (now, was, broken) => ((broken("plan") || broken("followup")) && same({ ...now, slow: 0 }, { ...was, slow: 0 })) || (broken("review") && now?.view === null && same({ ...now, view: 0 }, { ...was, view: 0 })), // the words stay as they were. With its own lines gone, it shows none
  },
} satisfies Looks;

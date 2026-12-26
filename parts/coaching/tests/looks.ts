import type { Looks } from "../../../server/tests/looks.ts";
import { has } from "../../../server/tests/needs.ts";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const TWO = has("two-sides"), NOTHING = "Without two sides there is no talk, so there is nothing to look at";
export default {
  async fill({ ok, people, done }) {
    const { finding } = await ok("coaching.finding", { collection: done, observation: "SECRET finding", sources: ["rope"] }, people.lead); await ok("coaching.action", { collection: done, finding, text: "SECRET plan" }, people.climber);
    await ok("coaching.comment", { collection: done, text: "SECRET comment", revision: 0 }, people.climber); await ok("coaching.factor", { collection: done, text: "SECRET factor", on: true }, people.lead); return { finding };
  },
  reads: ({ project, scored, done, waiting, early }) => !TWO ? [] : [["coaching.rounds", { project }], ["coaching.rounds", { project: scored }], ...[done, waiting, early].flatMap((collection): [string, object][] => [["coaching.read", { collection }], ["coaching.talk", { collection }]])],
  changes: { "coaching.finding": "Saves a finding", "coaching.action": "Saves something to do", ...(TWO ? {} : { "coaching.read": NOTHING, "coaching.rounds": NOTHING, "coaching.talk": NOTHING }) },
  damage: ["DROP TRIGGER notes_no_update", "UPDATE notes SET body = 'x'", "DROP TRIGGER coaching_endings_no_update", "UPDATE coaching_endings SET ending = 'x'"],
  // Without the plan, the talk goes on. Only what the plan says is missing, and with it how the talk stands.
  differ: { "coaching.talk": (now, was, broken) => broken("plan") && now?.plan === null && same({ ...now, plan: 0, mark: 0, standing: 0, slow: 0 }, { ...was, plan: 0, mark: 0, standing: 0, slow: 0 }) },
} satisfies Looks;

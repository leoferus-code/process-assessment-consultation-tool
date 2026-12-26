import type { Looks } from "../../../server/tests/looks.ts";

export default {
  async fill({ ok, people, done }) { const { finding } = await ok("coaching.finding", { collection: done, observation: "SECRET finding", sources: ["rope"] }, people.lead); await ok("coaching.action", { collection: done, finding, text: "SECRET plan" }, people.climber); return { finding }; },
  reads: w => [w.done, w.waiting, w.early].map((collection): [string, object] => ["coaching.read", { collection }]),
  changes: { "coaching.finding": "Saves a finding", "coaching.action": "Saves something to do" },
  damage: ["DROP TRIGGER notes_no_update", "UPDATE notes SET body = 'x'"],
} satisfies Looks;

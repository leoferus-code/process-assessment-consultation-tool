import type { Looks } from "../../../server/tests/looks.ts";

export default {
  async fill({ ok, people, done }) { const { finding } = await ok("findings.save", { collection: done, observation: "SECRET observation", guess: "SECRET guess", next: "SECRET advice" }, people.lead); return { finding }; },
  reads: ({ project, scored, done, waiting, early, closed, open }) => [["findings.rounds", { project }], ["findings.rounds", { project: scored }], ...[done, waiting, early, closed, open].map((collection): [string, object] => ["findings.list", { collection }])],
  damage: ["DROP TRIGGER findings_saved_no_update", "UPDATE findings_saved SET body = '{not json'"],
  leans: ["coaching"], // what people wrote down before this part existed is kept by the talks
  less: { "findings.list": ["two-sides", "scores"], "findings.rounds": ["two-sides", "scores"] }, // PACT's own findings come from their results
} satisfies Looks;

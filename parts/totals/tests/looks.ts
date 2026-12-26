import type { Looks } from "../../../server/tests/looks.ts";

export default {
  // Looking moves the totals on once. After that, they stay.
  async fill({ ok, people, project, scored }) { await ok("totals.read", { project }, people.chief); await ok("totals.read", { project: scored }, people.head); },
  reads: w => [w.project, w.scored].map((project): [string, object] => ["totals.read", { project }]),
  damage: ["INSERT OR REPLACE INTO snapshots (project, taken, body) SELECT id, 'x', '[[{' FROM projects"],
} satisfies Looks;

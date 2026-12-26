import type { Looks } from "../../../server/tests/looks.ts";

export default {
  reads: w => [...["overview.read", "between.read", "history.read"].map((n): [string, object] => [n, { project: w.project }]), ["history.read", { project: w.project, person: w.who.climber }], ...[w.done, w.waiting, w.early, w.closed].map((collection): [string, object] => ["comparison.read", { collection }])],
} satisfies Looks;

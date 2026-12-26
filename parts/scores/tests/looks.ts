import type { Looks } from "../../../server/tests/looks.ts";

export default {
  reads: w => [...[w.project, w.scored].map((project): [string, object] => ["scores.list", { project }]), ...[w.done, w.closed, w.open].flatMap(collection => ["official.read", "teams.read"].map((n): [string, object] => [n, { collection }])), ...[w.own, w.half].map((form): [string, object] => ["result.own", { form }]), ...w.keys.map((key): [string, object] => ["result.own", { key }])],
  brings: ["result"],
} satisfies Looks;

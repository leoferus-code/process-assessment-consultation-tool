import type { Looks } from "../../../server/tests/looks.ts";
import { gone } from "../../../server/tests/needs.ts";

export default {
  async fill({ ok, people, done, closed }) { const keep = async (needs: string, collection: string, kind: string) => (gone(needs) ? null : (await ok("report.freeze", { collection, kind, title: `SECRET ${kind}` }, kind === "comparison" ? people.lead : people.owner)).report as string); return [await keep("comparison.read", done, "comparison"), await keep("teams.read", closed, "team"), await keep("answers.read", closed, "answers")].filter(r => r !== null); },
  reads: w => [...[w.project, w.scored].map((project): [string, object] => ["report.list", { project }]), ...(w.made.reports as string[]).flatMap(report => ["report.read", "report.kit"].map((n): [string, object] => [n, { report }]))],
  damage: ["DROP TRIGGER reports_no_update", "UPDATE reports SET body = '{', versions = '9'"],
} satisfies Looks;

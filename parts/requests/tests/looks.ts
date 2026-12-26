import type { Looks } from "../../../server/tests/looks.ts";

// The requests themselves are made while the forms are filled in, in server/tests/breaking.ts.
export default {
  reads: w => [w.project, w.scored].map((project): [string, object] => ["request.list", { project }]),
  changes: { "form.help": "Asks for help in a form" },
  damage: ["UPDATE requests SET details = '['", "DELETE FROM history WHERE about IN (SELECT id FROM requests)"],
  brings: ["ask", "requests"],
} satisfies Looks;

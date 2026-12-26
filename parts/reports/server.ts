// Saved reports. The numbers come from the parts that work them out, and never change afterward.
import { Shapes } from "../../engine/src/index.ts";
import { action, NotForYou } from "../../server/src/part.ts";
import type { Base, PartServer } from "../../server/src/part.ts";

const { words, oneOf, group } = Shapes;
export default { open(base: Base) {
  const { records, signedIn, memberOf, can, mayFor, hush, seatsOf, reaches, twoSteps, refuse, ask, plainKit } = base;
  return { actions: {
    "report.list": action({
      evenOff: true, who: "Anyone who may see results. It lists only what they may open", input: group({ "project!": words }), async check(who, i) { const me = signedIn(who), m = await memberOf(me, i.project), kit = await records.template(i.project); if (!can(m, kit, "comparisons") && !can(m, kit, "team-reports")) throw new NotForYou(); twoSteps(me); return { me, m, kit }; },
      async run({ me, m, kit }, i) { const out = []; for (const r of await records.reports(i.project)) { const c = await records.collection(r.collections[0]!); if (can(m, kit, r.kind === "comparison" ? "comparisons" : "team-reports") && reaches(m, c, await seatsOf(me, c.id))) out.push({ ...r, round: c.label }); } return out; },
    }),
    // A frozen report is worked out here, never taken from the person who asks.
    "report.freeze": action({ who: "Anyone who may see that result", note: "Froze a report", input: group({ "collection!": words, "kind!": oneOf("comparison", "team", "answers"), "title!": words }), check: (me, i) => mayFor(me, i.collection, i.kind === "comparison" ? "comparisons" : "team-reports"),
      async run({ c }, i) {
        if (!c.released) refuse("Release the results first.");
        let slow = false; const result = await ask(`report.${i.kind}`, { project: c.project, round: c }, { seconds: 15, late: () => { slow = true; } }) ?? refuse(slow ? "This took too long, so nothing was saved. Try again in a moment." : "This part of the project is switched off, or isn't working right now.");
        return { report: await records.freezeReport({ project: c.project, title: i.title, kind: i.kind, collections: [c.id], result }) };
      } }),
    // The words and rules a saved report was made with, so it still reads the same after the project changes.
    "report.kit": action({
      evenOff: true, who: "Anyone who may see that result", input: group({ "report!": words }), async check(me, i) { signedIn(me); const r = await hush(records.readReport(i.report)); await mayFor(me, r.collections[0]!, r.kind === "comparison" ? "comparisons" : "team-reports"); return r; },
      async run(r) { const c = await records.collection(r.collections[0]!), kit = await records.template(c.project, r.versions[0]); return { kit: plainKit(kit) }; },
    }),
    "report.read": action({
      evenOff: true, who: "Anyone who may see that result", input: group({ "report!": words }),
      async check(me, i) { signedIn(me); const r = await hush(records.readReport(i.report)); await mayFor(me, r.collections[0]!, r.kind === "comparison" ? "comparisons" : "team-reports"); return r; },
      run: async r => r,
    }),
  } };
} } satisfies PartServer;

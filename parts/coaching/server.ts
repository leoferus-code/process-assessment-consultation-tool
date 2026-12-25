// Findings and a shared plan, for both people after release and those who may coach them.
import { Shapes } from "../../engine/src/index.ts";
import { action, NotForYou } from "../../server/src/part.ts";
import type { Base, PartServer, Account, Input } from "../../server/src/part.ts";

const { words, text, list, group } = Shapes;
export default { open(base: Base) {
  const { records, signedIn, memberOf, can, mayFor, hush, seatsOf, tookPart, reaches, twoSteps } = base;
  async function coaching(who: Account | null, i: Input) {
    const me = signedIn(who), c = await hush(records.collection(i.collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, c.id);
    const others = can(m, kit, "coaching") && reaches(m, c, seats), own = tookPart(seats) && can(m, kit, "own-coaching") && c.released !== null;
    if (!others && !own) throw new NotForYou();
    if (others) twoSteps(me);
    return { c };
  }
  return { actions: {
    "coaching.read": action({
      evenOff: true, who: "Both people after release, and those who may coach them", input: group({ "collection!": words }), check: coaching,
      async run({ c }) { const findings = (await records.notes(c.project, "finding")).filter(f => f.collection === c.id), actions = (await Promise.all(findings.map(f => records.notes(c.project, "action", f.id)))).flat(); return { findings, actions: await Promise.all(actions.map(async a => ({ ...a, history: await records.history(a.id), reviews: await records.notes(c.project, "review", a.id) }))) }; },
    }),
    "coaching.finding": action({ who: "Those who may coach these people", input: group({ "collection!": words, "observation!": words, item: text, evidence: text, interpretation: text, limits: text, nextStep: text, "sources!": list(words) }), check: (me, i) => mayFor(me, i.collection, "coaching"), run: async ({ c }, i) => ({ finding: await records.addFinding({ ...(i as { observation: string; sources: string[] }), project: c.project }) }) }),
    "coaching.action": action({
      who: "Both people after release, and those who may coach them", input: group({ "collection!": words, "finding!": words, "text!": words, owner: text, due: text, target: text, window: text, reviewer: text }), check: coaching,
      async run({ c }, { collection: _c, ...a }) { if (!(await records.notes(c.project, "finding")).some(f => f.id === a.finding && f.collection === c.id)) throw new NotForYou(); return { action: await records.addAction({ ...(a as { text: string; finding: string }), project: c.project, source: "own" }) }; },
    }),
  } };
} } satisfies PartServer;

// The talk about one round, for both people after release and those who may coach them. Findings and actions from before Phase 4 stay readable here.
import { compare, scaleOf, Shapes } from "../../engine/src/index.ts";
import { action, hasRights, noNames, NotForYou, onlyGrows, ratingsFor, WITH_RIGHTS } from "../../server/src/part.ts";
import type { Base, PartServer, Account, Input, Round } from "../../server/src/part.ts";
import { comment, end, endingsFor, factor, isOpen, settingsOf, standing } from "./talk.ts";
import type { Ending, Talk } from "./talk.ts";

const { words, text, whole, yes, list, group } = Shapes;
export default {
  tables: {
    steps: [[
      "CREATE TABLE coaching_comments (project TEXT NOT NULL, collection TEXT NOT NULL, person TEXT NOT NULL, revision INTEGER NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (collection, person, revision)) STRICT", ...onlyGrows("coaching_comments", ["project", "collection", "revision", "text", "at"]),
      "CREATE TABLE coaching_factors (id TEXT PRIMARY KEY, project TEXT NOT NULL, collection TEXT NOT NULL, person TEXT, text TEXT NOT NULL, at TEXT NOT NULL, gone TEXT) STRICT", "CREATE INDEX coaching_factors_round ON coaching_factors (collection)",
      "CREATE TABLE coaching_endings (id TEXT PRIMARY KEY, project TEXT NOT NULL, collection TEXT NOT NULL, person TEXT, ending TEXT NOT NULL, plan TEXT NOT NULL, at TEXT NOT NULL) STRICT", "CREATE INDEX coaching_endings_round ON coaching_endings (collection)", ...onlyGrows("coaching_endings", ["id", "project", "collection", "ending", "plan", "at"]),
    ]],
    own: { coaching_comments: { people: ["person"] }, coaching_factors: { people: ["person"] }, coaching_endings: { people: ["person"] } },
  },
  open(base: Base) {
  const { db, records, signedIn, memberOf, can, mayFor, hush, seatsOf, tookPart, reaches, twoSteps, refuse } = base;
  async function coaching(who: Account | null, i: Input) {
    const me = signedIn(who), c = await hush(records.collection(i.collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, c.id);
    const others = can(m, kit, "coaching") && reaches(m, c, seats), own = tookPart(seats) && can(m, kit, "own-coaching") && c.released !== null;
    if (!others && !own) throw new NotForYou();
    if (others) twoSteps(me);
    return { me, c, kit };
  }
  // The talk itself opens with the results, for everyone.
  const talking = async (who: Account | null, i: Input) => { const ready = await coaching(who, i); if (!isOpen(ready.c)) refuse("This talk opens once the results of the round are out."); return ready; };
  type Person = { id: string; name: string; side: string; account: boolean };
  const peopleOf = async (c: Round): Promise<Person[]> => (await db.all<{ id: string; name: string | null; side: string; account: number }>(`SELECT f.person AS id, p.name, f.perspective AS side, m.account IS NOT NULL AS account FROM forms f LEFT JOIN people p ON p.project = ? AND p.id = f.person LEFT JOIN members m ON m.project = ? AND m.account = f.person AND ${WITH_RIGHTS} WHERE f.collection = ? AND f.perspective IS NOT NULL AND f.person IS NOT NULL AND f.state <> 'draft' ORDER BY f.rowid`, [c.project, c.project, c.id])).map(p => ({ id: p.id, name: p.name ?? "", side: p.side, account: p.account === 1 }));
  // Whoever has no account can't write or answer here, so nobody waits for them.
  async function talkOf(c: Round, people: Person[]): Promise<Talk> {
    const comments = await db.all<{ who: string; text: string; revision: number }>("SELECT person AS who, text, revision FROM coaching_comments k WHERE collection = ? AND revision = (SELECT MAX(revision) FROM coaching_comments x WHERE x.collection = k.collection AND x.person = k.person) ORDER BY person", [c.id]), said = await db.all<{ who: string; ending: Ending; plan: string }>("SELECT person AS who, ending, plan FROM coaching_endings WHERE collection = ? ORDER BY rowid", [c.id]);
    return { people: [...new Set(people.filter(p => p.account).map(p => p.id))], comments, factors: await db.all("SELECT person AS who, text FROM coaching_factors WHERE collection = ? AND gone IS NULL ORDER BY rowid", [c.id]), said: [...new Map(said.map(x => [x.who, x])).values()] };
  }
  const planFor = async (me: Account, c: Round) => { let slow = ""; const p = await base.ask<{ plan: string | null; tasks: { text: string; who: string | null; day: string | null; status: string }[]; mark: string }>("plan.forRound", { me, project: c.project, collection: c.id }, { late: part => { slow = part; } }); return { slow, plan: p && typeof p.mark === "string" && Array.isArray(p.tasks) ? p : null }; };
  const OFF = "no plan here"; // the mark when nobody can say what the plan is
  // What to begin with: the first question in the project's own order.
  async function firstOf(c: Round) { const { kit, collection } = await records.asCollection(c.id), r = compare(kit, collection), lead = r.lead; if (!lead) return null; const row = r.rows.find(x => x.id === lead.id)!; return { title: (lead.item.title as string | undefined) ?? lead.item.text ?? lead.id, sides: [kit.comparison!.direction.value, kit.comparison!.direction.minus].map(id => ({ side: kit.organization?.perspectives?.find(p => p.id === id)?.label ?? id, says: scaleOf(kit, lead.item)?.options.find(o => o.value === row.raw[id])?.label ?? String(row.raw[id] ?? "") })) }; }
  return { actions: {
    "coaching.read": action({
      evenOff: true, who: "Both people after release, and those who may coach them", input: group({ "collection!": words }), check: coaching,
      async run({ c }) { const findings = (await records.notes(c.project, "finding")).filter(f => f.collection === c.id), actions = (await Promise.all(findings.map(f => records.notes(c.project, "action", f.id)))).flat(); return { findings, actions: await Promise.all(actions.map(async a => ({ ...a, history: await records.history(a.id), reviews: await records.notes(c.project, "review", a.id) }))) }; },
    }),
    "coaching.finding": action({ who: "Those who may coach these people", input: group({ "collection!": words, "observation!": words, item: text, evidence: text, interpretation: text, limits: text, nextStep: text, "sources!": list(words) }), check: (me, i) => mayFor(me, i.collection, "coaching"), run: async ({ c }, i) => (!isOpen(c) ? refuse("Coaching opens once the results of the round are out.") : { finding: await records.addFinding({ ...(i as { observation: string; sources: string[] }), project: c.project }) }) }),
    "coaching.action": action({
      who: "Both people after release, and those who may coach them", input: group({ "collection!": words, "finding!": words, "text!": words, owner: text, due: text, target: text, window: text, reviewer: text }), check: talking,
      async run({ c }, { collection: _c, ...a }) { if (!(await records.notes(c.project, "finding")).some(f => f.id === a.finding && f.collection === c.id)) throw new NotForYou(); return { action: await records.addAction({ ...(a as { text: string; finding: string }), project: c.project, source: "own" }) }; },
    }),
    "coaching.rounds": action({
      who: "Anyone in the project. It lists only the talks they may open", input: group({ "project!": words }), async check(who, i) { const me = signedIn(who); if (!hasRights(await memberOf(me, i.project))) throw new NotForYou(); return me; },
      async run(me, i) { const out = []; for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NOT NULL AND stopped IS NULL ORDER BY rowid DESC", [i.project])) { try { const { c } = await coaching(me, { collection: id }); if (!c.kit.comparison) continue; const about = await base.aboutWhom(c); out.push({ id, label: c.label, about: (await base.nameFor(c.project, about)) ?? c.subject ?? null }); } catch (e) { if (!(e instanceof NotForYou) && (e as Error).name !== "NeedsTwoSteps") throw e; } } return out; },
    }),
    "coaching.talk": action({
      who: "Both people once the results are out, and those who may coach them", input: group({ "collection!": words }), check: talking,
      async run({ me, c, kit }) {
        const people = await peopleOf(c), t = await talkOf(c, people), { plan, slow } = await planFor(me, c), s = settingsOf(kit), name = new Map(people.map(p => [p.id, p.name]));
        const ratings = (await ratingsFor(base, me, c)) !== null;
        return { slow: slow ? [slow] : [], round: c.label, ratings, first: ratings ? await firstOf(c) : null, mine: t.people.includes(me.id), people: people.map(({ id, ...p }) => ({ ...p, me: id === me.id, comment: t.comments.find(x => x.who === id) ? { text: t.comments.find(x => x.who === id)!.text, revision: t.comments.find(x => x.who === id)!.revision } : null, ending: t.said.find(x => x.who === id)?.ending ?? null })),
          factors: t.factors.map(f => ({ text: f.text, by: name.get(f.who) ?? "", me: f.who === me.id })), pick: s.contributingFactors ?? [], questions: s.guidedQuestions ?? [], endings: endingsFor(s), plan: plan && { id: plan.plan, tasks: plan.tasks }, mark: plan?.mark ?? OFF, standing: standing(t, plan?.mark ?? OFF) };
      },
    }),
    // Whose comment it is comes from the sign-in, never from the page.
    "coaching.comment": action({
      who: "The people this round is about, each their own", note: "Wrote a comment in a talk", input: group({ "collection!": words, "text!": text, "revision!": whole }), check: talking,
      async run({ me, c }, i) { const t = comment(await talkOf(c, await peopleOf(c)), me.id, i.text, i.revision); if (t === "changed") return { changed: true }; if ("problem" in t) return refuse(t.problem); await records.onlyIf("SELECT 1 WHERE COALESCE((SELECT MAX(revision) FROM coaching_comments WHERE collection = ? AND person = ?), 0) = ?", [c.id, me.id, i.revision], [{ sql: "INSERT INTO coaching_comments (project, collection, person, revision, text, at) VALUES (?, ?, ?, ?, ?, ?)", values: [c.project, c.id, me.id, i.revision + 1, i.text.trim(), base.time()] }]); return { changed: false }; },
    }),
    "coaching.factor": action({
      who: "The people this round is about", note: "Changed what might explain it", input: group({ "collection!": words, "text!": words, "on!": yes }), check: talking,
      async run({ me, c }, i) { const was = await talkOf(c, await peopleOf(c)), t = factor(was, me.id, i.text, i.on); if ("problem" in t) return refuse(t.problem); if (t === was) return; await db.batch([i.on ? { sql: "INSERT INTO coaching_factors (id, project, collection, person, text, at) SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM coaching_factors WHERE collection = ? AND gone IS NULL AND lower(text) = lower(?))", values: [base.newId(), c.project, c.id, me.id, i.text.trim(), base.time(), c.id, i.text.trim()] } : { sql: "UPDATE coaching_factors SET gone = ? WHERE collection = ? AND person = ? AND gone IS NULL AND lower(text) = lower(?)", values: [base.time(), c.id, me.id, i.text.trim()] }]); },
    }),
    "coaching.end": action({
      who: "The people this round is about, each for themself", note: "Said how a talk ended", input: group({ "collection!": words, "ending!": words, "mark!": words }), check: talking,
      async run({ me, c, kit }, i) { const { plan, slow } = await planFor(me, c); if (slow) return refuse("The plan took too long to answer, so your answer isn't saved yet. Try again in a moment."); const now = plan?.mark ?? OFF, t = end(await talkOf(c, await peopleOf(c)), me.id, i.ending, now, settingsOf(kit)); if ("problem" in t) return refuse(t.problem); if (i.ending !== "not-yet" && i.mark !== now) return refuse("The plan changed a moment ago. Read it again, then answer."); await db.batch([{ sql: "INSERT INTO coaching_endings (id, project, collection, person, ending, plan, at) VALUES (?, ?, ?, ?, ?, ?, ?)", values: [base.newId(), c.project, c.id, me.id, i.ending, now, base.time()] }]); },
    }),
  },
  gives: {
    ...noNames("coaching"),
    // Talks that still have to happen, for the reviewer's list.
    "review.waiting": async ({ me, project }: { me: Account; project: string }) => {
      const out = []; let slow = "";
      for (const { id, released } of await db.all<{ id: string; released: string }>("SELECT id, released FROM collections WHERE project = ? AND released IS NOT NULL AND stopped IS NULL ORDER BY rowid", [project])) { try { const { c } = await coaching(me, { collection: id }); if (!c.kit.comparison) continue; const t = await talkOf(c, await peopleOf(c)); if (t.people.length < 2) continue; const p = slow ? null : await planFor(me, c); if (!p || p.slow) { slow ||= p!.slow; continue; } const s = standing(t, p.plan?.mark ?? OFF); if (["not-talked", "waiting", "plan-changed"].includes(s)) out.push({ about: `talk ${id}`, title: c.label, reason: "talk", since: released, opens: `act/coaching/${id}` }); } catch (e) { if (!(e instanceof NotForYou) && (e as Error).name !== "NeedsTwoSteps") throw e; } }
      return slow ? [...out, { slow }] : out;
    },
  } };
} } satisfies PartServer;

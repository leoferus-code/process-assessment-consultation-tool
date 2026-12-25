// Comparing two sides: one person, everybody, the raters with each other, and one person over time.
import { answeredHow, betweenObservers, changeBetween, compare, compareSeveral, seenIn, Shapes, urgentTier } from "../../engine/src/index.ts";
import type { Answers, Template } from "../../engine/src/index.ts";
import { action, NeedsTwoSteps, NotForYou } from "../../server/src/part.ts";
import type { Account, Base, PartServer, Round } from "../../server/src/part.ts";

const { words, text, list, group } = Shapes;
export default { open(base: Base) {
  const { db, records, signedIn, memberOf, can, may, hush, seatsOf, tookPart, reaches, releases, twoSteps, nameFor, aboutWhom, everyoneIn } = base;
  const comparisonOf = async (id: string) => { const { kit, collection } = await records.asCollection(id), r = compare(kit, collection); return { version: kit.version, ...r, notes: Object.fromEntries([kit.comparison!.direction.minus, kit.comparison!.direction.value].map(id => [id, Object.fromEntries(Object.entries((collection.submissions?.find(s => s.perspective === id)?.evidence ?? {}) as Record<string, string>).filter(([q]) => r.rows.some(x => x.id === q)))])),
    // Every form apart, so the reader can pick observers. All of it may be seen by whoever may see the comparison.
    forms: await withNames(id, { ...collection, submissions: sidesOnly(kit, collection.submissions ?? [], new Set(r.rows.map(x => x.id))) }), ...(collection.scope ? { scope: collection.scope } : {}) }; };
  // Only the two sides that are compared, and only the questions the comparison shows.
  const sidesOnly = (kit: Template, list: NonNullable<Awaited<ReturnType<typeof records.asCollection>>["collection"]["submissions"]>, shown: Set<string>) => list.filter(s => s.perspective === kit.comparison!.direction.minus || s.perspective === kit.comparison!.direction.value).map(s => { const only = (o: unknown) => Object.fromEntries(Object.entries((o ?? {}) as object).filter(([q]) => shown.has(q))); return { ...s, answers: only(s.answers) as Answers, evidence: only(s.evidence), supportRequests: (s.supportRequests || []).filter(x => shown.has(x.item)) }; });
  const withNames = async (id: string, collection: Awaited<ReturnType<typeof records.asCollection>>["collection"]) => { const { project } = await records.collection(id); return Promise.all((collection.submissions || []).filter(s => s.state !== "draft").map(async s => ({ ...s, name: await nameFor(project, String(s.who)) }))); };
  return { gives: {
    // Rounds where everybody has answered, and somebody has to look and release. For the reviewer's list. It says that something is urgent, never what.
    "review.waiting": async ({ me, project }: { me: Account; project: string }) => {
      try {
        const { m, kit } = await may(me, project, "comparisons"), out: object[] = []; if (!releases(m, kit)) return out;
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NULL AND stopped IS NULL ORDER BY rowid", [project])) {
          const c = await records.collection(id), seats = await seatsOf(me, id); if (!c.kit.comparison || !reaches(m, c, seats) || seats.some(s => !s.sent) || !(await everyoneIn(id))) continue;
          const r = compare(c.kit, (await records.asCollection(id)).collection); if (r.status !== "compared") continue; const one = { about: `round ${id}`, title: c.label, opens: `discover/compare/${id}` }; out.push({ ...one, reason: "release" }); if (r.ranked.some(u => u.reasons.some(x => x.tier === urgentTier(c.kit)))) out.push({ ...one, reason: "urgent" });
        }
        return out;
      } catch (e) { if (e instanceof NotForYou || e instanceof NeedsTwoSteps) return []; throw e; }
    },
    // What a saved report holds.
    "report.comparison": ({ round }: { round: Round }) => (round.kit.comparison ? comparisonOf(round.id) : null),
  }, actions: {
    "comparison.read": action({
      who: "Both people after release. The role that releases, once both forms are sent", input: group({ "collection!": words }),
      async check(who, i) {
        const me = signedIn(who), c = await hush(records.collection(i.collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, c.id);
        const others = can(m, kit, "comparisons") && reaches(m, c, seats), own = tookPart(seats) && can(m, kit, "own-comparison");
        if (!c.kit.comparison || !(others || (own && c.released))) throw new NotForYou();
        if (others) twoSteps(me);
        return { c, early: others && releases(m, kit), busy: seats.some(s => !s.sent) };
      },
      async run({ c, early, busy }) {
        if (c.released) return comparisonOf(c.id);
        if (!early) return { status: "not released" };
        const r = await comparisonOf(c.id);
        // Before everyone who was asked has sent theirs, the answers stay closed. Only that something urgent waits is said, and not to someone who still has to give their own view.
        if (await everyoneIn(c.id) && r.status === "compared") return r;
        return { status: "waiting", excluded: r.excluded.length ? r.excluded : [{ perspective: c.kit.comparison!.direction.minus, reason: "Not sent yet." }], urgent: !busy && (r.status === "compared" ? r.ranked : r.urgent).some(u => u.reasons.some(x => x.tier === urgentTier(c.kit))) };
      },
    }),
    // Everyone this person is responsible for, one line each. Rounds that aren't complete say only what is missing.
    "overview.read": action({
      who: "Those who may see comparisons", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "comparisons"),
      async run({ me, m, kit }, i) {
        const out = [];
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? ORDER BY rowid DESC", [i.project])) {
          const c = await records.collection(id), seats = await seatsOf(me, id); if (!c.kit.comparison || !reaches(m, c, seats)) continue;
          const all = c.released !== null || (releases(m, kit) && (await everyoneIn(id))), { collection } = await records.asCollection(id), who = await aboutWhom(c), base = { id, label: c.label, round: c.round ?? null, subject: await nameFor(c.project, who) ?? c.subject ?? c.label, who, groups: c.groups ?? [], released: c.released, version: c.version, release: releases(m, kit) };
          if (!all) { const r = compare(c.kit, collection), busy = seats.some(s => !s.sent); out.push({ ...base, status: "waiting", missing: r.excluded.map(x => x.perspective), urgent: !busy && (releases(m, kit)) && r.urgent.some(u => u.reasons.some(x => x.tier === urgentTier(c.kit))) }); continue; }
          const s = compareSeveral(c.kit, collection), lead = s.ranked[0] ?? null, first = compare(c.kit, collection); if (first.status !== "compared") { out.push({ ...base, status: "waiting", missing: first.excluded.map(x => x.perspective), urgent: false }); continue; }
          out.push({ ...base, status: "compared", observers: s.observers.length, review: s.ranked.some(x => x.reasons.some(y => y.tier === urgentTier(c.kit))), lead: lead && { id: lead.id, tier: lead.tier, urgent: lead.reasons.some(y => y.tier === urgentTier(c.kit)), gap: lead.gap, answers: lead.answers, critical: lead.item.critical === true, title: (lead.item.title as string | undefined) ?? lead.item.text }, coverage: first.coverage, requests: first.rows.reduce((n, r) => n + r.supportRequests.length, 0), points: Object.fromEntries(s.average.filter(a => { const now = kit.items?.find(q => q.id === a.id); return now && answeredHow(kit, now) === answeredHow(c.kit, a.item); }).map(a => [a.id, [a.own, a.average]])) });
        }
        return out;
      },
    }),
    // Observers next to each other. For those who run the reviews, never for the person who was rated.
    "between.read": action({
      who: "Those who may see comparisons", input: group({ "project!": words, include: list(words) }), check: (me, i) => may(me, i.project, "comparisons"),
      async run({ me, m, kit }, i) {
        const seen = [], names: Record<string, string> = {};
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? ORDER BY rowid", [i.project])) {
          const c = await records.collection(id); if (!c.kit.comparison || !kit.comparison || c.kit.comparison.direction.minus !== kit.comparison.direction.minus || !reaches(m, c, await seatsOf(me, id)) || !(c.released !== null || (releases(m, kit) && (await everyoneIn(id))))) continue;
          const { collection } = await records.asCollection(id), one = seenIn(c.kit, collection, { subject: await aboutWhom(c), ...(c.round === undefined ? {} : { round: c.round }) }), same = new Set((kit.items || []).filter(q => { const old = c.kit.items?.find(o => o.id === q.id); return old && answeredHow(c.kit, old) === answeredHow(kit, q); }).map(q => q.id));
          seen.push({ ...one, ratings: one.ratings.map(r => ({ ...r, points: Object.fromEntries(Object.entries(r.points).filter(([q]) => same.has(q))) })) });
          for (const r of one.ratings) names[r.who] ??= (await nameFor(i.project, r.who)) ?? "";
        }
        return { ...betweenObservers(kit, seen, i.include), names };
      },
    }),
    // One person over time. The person sees their own released rounds, and those responsible see the people they may see.
    "history.read": action({
      who: "The person themself after release, and those who may see history", input: group({ "project!": words, person: text }),
      async check(who, i) { const me = signedIn(who), m = await memberOf(me, i.project), kit = await records.template(i.project), others = can(m, kit, "history"), about = i.person ?? me.id; if (!(others || (about === me.id && can(m, kit, "own-history")))) throw new NotForYou(); if (others) twoSteps(me); return { me, m, kit, others, about }; },
      async run({ me, m, kit, others, about }, i) {
        const rounds: { c: Round; own: Answers; seen: Answers; one: boolean; points: Record<string, (number | null)[]>; label: string; date: string }[] = [];
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NOT NULL ORDER BY rowid", [i.project])) {
          const c = await records.collection(id); if (!c.kit.comparison || (await aboutWhom(c)) !== about || !(about === me.id || (others && reaches(m, c, await seatsOf(me, id))))) continue;
          const { collection } = await records.asCollection(id), s = compareSeveral(c.kit, collection), own = (collection.submissions || []).find(x => x.perspective === c.kit.comparison!.direction.value), seen = (collection.submissions || []).find(x => x.perspective === c.kit.comparison!.direction.minus);
          rounds.push({ c, own: own?.answers ?? {}, seen: seen?.answers ?? {}, one: s.observers.length === 1, points: Object.fromEntries(s.average.filter(a => { const now = kit.items?.find(q => q.id === a.id); return now && answeredHow(kit, now) === answeredHow(c.kit, a.item); }).map(a => [a.id, [a.own, a.average]])), label: c.label, date: c.released!.slice(0, 10) });
        }
        const setting = (c: { scope?: string }) => (c.scope ? { scope: c.scope } : {});
        return { name: rounds.length || about === me.id ? await nameFor(i.project, about) : null, rounds: rounds.map(r => ({ id: r.c.id, label: r.label, round: r.c.round ?? null, date: r.date, version: r.c.version, points: r.points })),
          changes: rounds.slice(1).map((r, n) => { const b = rounds[n]!; return { from: b.label, to: r.label, own: changeBetween({ kit: b.c.kit, answers: b.own, setting: setting(b.c) }, { kit: r.c.kit, answers: r.own, setting: setting(r.c) }), seen: b.one && r.one ? changeBetween({ kit: b.c.kit, answers: b.seen, setting: setting(b.c) }, { kit: r.c.kit, answers: r.seen, setting: setting(r.c) }) : null }; }) };
      },
    }),
  } };
} } satisfies PartServer;

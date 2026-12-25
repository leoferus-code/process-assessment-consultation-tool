// Scores, levels and fixes: one form, the official form, and groups.
import { mayDo, officialOf, scoreOne, Shapes, teamFacts } from "../../engine/src/index.ts";
import { action, formInput, NotForYou } from "../../server/src/part.ts";
import type { Base, PartServer, Round } from "../../server/src/part.ts";

const { words, group } = Shapes;
export default { open(base: Base) {
  const { db, records, may, mayFor, myForm, seatsOf, reaches, strictest, partOn } = base;
  const teamsOf = async (c: { id: string; project: string; released: string | null }) => {
    const { kit: own, responses } = await records.asResponses([c.id]), kit = await strictest(c, own);
    if (c.released) return { version: kit.version, sent: responses.length, closed: true, facts: teamFacts(kit, responses) };
    // While a round is open, group results would change by one person at a time. So only the official score shows, because it speaks for the place.
    // With two sides, even that would show one side before the other is in.
    const o = kit.organization?.perspectives?.length ? null : officialOf(kit, responses), s = o && scoreOne(kit, o.answers, o.stage);
    return { version: kit.version, sent: responses.length, closed: false, official: s ? { overall: s.overall, level: s.level, reasons: s.reasons } : null };
  };
  return { gives: {
    "report.team": ({ round }: { round: Round }) => teamsOf(round),
    // May the person who filled in this form see their own result?
    "form.read": ({ round, form }: { round: Round; form: { state: string; role: string | null } }) => ({ may: { result: form.state !== "draft" && form.role !== null && partOn(round.kit) && mayDo(round.kit, form.role, "own-result") } }),
  }, actions: {
    "result.own": action({
      who: "The person whose form it is, if their role may see it", input: group(formInput),
      async check(me, i) {
        const { form } = await myForm(me, i), f = await records.form(form), c = await records.collection(f.collection), kit = await records.template(c.project);
        if (f.state === "draft" || !f.role || !mayDo(kit, f.role, "own-result")) throw new NotForYou();
        return { form, f, c };
      },
      async run({ form, f, c }) {
        const answers = Object.fromEntries(Object.entries(await records.answers(form)).filter(([, a]) => a.value !== null).map(([id, a]) => [id, a.value]));
        return { version: c.version, ...scoreOne(c.kit, answers as never, f.stage ?? undefined) };
      },
    }),
    // Every round of a scored project in one line: the official result, the weakest section, and what changed since the time before.
    "scores.list": action({
      who: "Anyone who may see team reports", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "team-reports"),
      async run({ me, m }, i) {
        const out: { id: string; label: string; subject: string | null; round: number | null; groups: { by: string; name: string }[]; released: string | null; version: string; sent: number; official: null | { date: string; overall: number; level: string | null; stage: string | null; weakest: string[]; open: number }; change: null | { from: string; points: number; same: boolean } }[] = [], before = new Map<string, { label: string; overall: number; version: string }>();
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? ORDER BY rowid", [i.project])) {
          const c = await records.collection(id); if (!reaches(m, c, await seatsOf(me, id))) continue;
          const { kit, responses } = await records.asResponses([id]), o = c.stopped || kit.organization?.perspectives?.length ? null : officialOf(kit, responses), s = o && scoreOne(kit, o.answers, o.stage), subject = c.subject ?? c.label, low = s?.sections.length ? Math.min(...s.sections.map(x => x.score!)) : 100, was = before.get(subject), done = s && s.overall !== null;
          out.push({ id, label: c.label, subject: c.subject ?? null, round: c.round ?? null, groups: c.groups ?? [], released: c.released, version: c.version, sent: responses.length, official: done ? { date: o.date.slice(0, 10), overall: s.overall!, level: s.level, stage: o.stage ?? null, weakest: low >= 100 - 1e-9 ? [] : s.sections.filter(x => x.score! <= low + 1e-9).map(x => x.name), open: s.fixes.filter(f => f.mustHave).length } : null, change: done && was ? { from: was.label, points: s.overall! - was.overall, same: was.version === c.version } : null });
          if (done) before.set(subject, { label: c.label, overall: s.overall!, version: c.version });
        }
        return out.reverse();
      },
    }),
    // The official form, with its scores and fixes. It speaks for the whole place, so it stands by itself.
    "official.read": action({ who: "Anyone who may see team reports", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "team-reports"), async run({ c }) { if (c.stopped || c.kit.organization?.perspectives?.length) return null; const { kit, responses } = await records.asResponses([c.id]), o = officialOf(kit, responses); return o ? { role: o.role, date: o.date.slice(0, 10), stage: o.stage ?? null, version: kit.version, ...scoreOne(kit, o.answers, o.stage) } : null; } }),
    "teams.read": action({ who: "Anyone who may see team reports", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "team-reports"), run: ({ c }) => teamsOf(c) }),
  } };
} } satisfies PartServer;

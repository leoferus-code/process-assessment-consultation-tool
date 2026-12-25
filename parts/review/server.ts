// What needs a person, and totals for people who may see no names. Everything here comes from other parts. What they don't answer is simply not there.
import { groupMinimum, Shapes } from "../../engine/src/index.ts";
import { action, Changed, NotForYou } from "../../server/src/part.ts";
import type { Account, Base, PartServer } from "../../server/src/part.ts";
import { leadersView, lookOf, nextLook } from "./leaders.ts";
import type { Look, PersonWork } from "./leaders.ts";
import { queue, REASONS } from "./queue.ts";
import type { ReviewSettings, Waiting } from "./queue.ts";
import { comingBack } from "./repeats.ts";
import type { Heard } from "./repeats.ts";

const { words, group } = Shapes, words1 = (v: unknown): v is string => typeof v === "string" && v !== "", MOST = 500;
const soundLine = (w: any): w is Waiting => Boolean(w) && [w.about, w.title, w.opens].every(words1) && REASONS.includes(w.reason) && /^[a-z]+\/[\w\-/ >:.%]*$/i.test(w.opens) && (w.since === undefined || typeof w.since === "string");
interface Work { who: string; groups: Record<string, string>; task: { id: string; status: string } }
const soundWork = (w: any): w is Work => Boolean(w) && words1(w.who) && Boolean(w.groups) && typeof w.groups === "object" && words1(w.task?.id) && words1(w.task?.status);

export default {
  tables: {
    // Every look at the totals, one line for each person. No action ever gives them out. They are in the backup, because without them the first totals after a restore could be compared with the ones somebody remembers.
    steps: [["CREATE TABLE review_looks (project TEXT NOT NULL, look INTEGER NOT NULL, person TEXT NOT NULL, tasks INTEGER NOT NULL, finished INTEGER NOT NULL, improved INTEGER NOT NULL, groups TEXT NOT NULL, taken TEXT NOT NULL, PRIMARY KEY (project, look, person)) STRICT"]],
    own: { review_looks: { people: ["person"] } },
  },
  open(base: Base) {
    const { db, records } = base, input = group({ "project!": words }), MAY = ["comparisons", "coaching", "team-reports", "plan:manage"];
    const reviewer = async (who: Account | null, i: { project: string }) => { const me = base.signedIn(who), m = await base.memberOf(me, i.project), kit = await base.hush(records.template(i.project)); if (!MAY.some(p => base.can(m, kit, p))) throw new NotForYou(); base.twoSteps(me); return { me, kit }; };
    const lines = async (me: Account, project: string, kit: Awaited<ReturnType<typeof reviewer>>["kit"]) => { const s = kit.modules?.find(m => m.id === "review")?.settings as ReviewSettings | undefined, all = (await base.askAll<unknown>("review.waiting", { me, project })).flatMap(x => (Array.isArray(x) ? x : [])).filter(soundLine); return queue(all, Array.isArray(s?.order) ? s.order : []).slice(0, MOST); };
    async function looks(project: string): Promise<{ list: Look[]; taken: string | null }> { const rows = await db.all<{ look: number; person: string; tasks: number; finished: number; improved: number; groups: string; taken: string }>("SELECT look, person, tasks, finished, improved, groups, taken FROM review_looks WHERE project = ? ORDER BY look, person", [project]), out = new Map<number, PersonWork[]>(); for (const r of rows) out.set(r.look, [...(out.get(r.look) ?? []), { who: r.person, groups: JSON.parse(r.groups), tasks: r.tasks, finished: r.finished, improved: r.improved }]); return { list: [...out.values()].map(lookOf), taken: rows.at(-1)?.taken ?? null }; }
    // Both parts have to answer. If one can't, the earlier numbers stay, because "nobody got better" would be wrong.
    async function workNow(project: string): Promise<PersonWork[] | null> {
      const work = await base.ask<unknown[]>("plan.work", { project }); if (!Array.isArray(work) || !work.every(soundWork)) return null;
      const better = await base.ask<unknown[]>("followup.improved", { project, tasks: work.map(w => w.task) }); if (!Array.isArray(better)) return null;
      const yes = new Set(better), people = new Map<string, PersonWork>();
      for (const w of work) { const p = people.get(w.who) ?? { who: w.who, groups: { ...w.groups }, tasks: 0, finished: 0, improved: 0 }; people.set(w.who, p); p.tasks++; if (w.task.status === "completed") p.finished++; if (yes.has(w.task.id)) p.improved++; for (const [by, name] of Object.entries(p.groups)) if (w.groups[by] !== undefined && w.groups[by] !== name) delete p.groups[by]; } // somebody with tasks in two places belongs to neither
      return [...people.values()];
    }
    return {
      actions: {
        "review.queue": action({ who: "Those who may see results about others, or make plans. Each part answers only with what they may open", input, check: reviewer, run: async ({ me, kit }, i) => ({ lines: await lines(me, i.project, kit) }) }),
        "review.leaders": action({
          who: "Anyone who may see totals", input, check: (who, i) => base.may(who, i.project, "totals"),
          async run({ kit }, i) {
            for (let turn = 0; ; turn++) {
              const { list, taken } = await looks(i.project), now = await workNow(i.project), next = now && nextLook(list, now, groupMinimum(kit));
              if (!next) { const last = list.at(-1); return { view: last ? leadersView(last, groupMinimum(kit)) : null, taken }; }
              const day = base.time().slice(0, 10), at = list.length + 1;
              try { await records.onlyIf("SELECT 1 WHERE COALESCE((SELECT MAX(look) FROM review_looks WHERE project = ?), 0) = ?", [i.project, list.length], [{ sql: "INSERT INTO review_looks (project, look, person, tasks, finished, improved, groups, taken) SELECT ?, ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]'), json_extract(value, '$[4]'), ? FROM json_each(?)", values: [i.project, at, day, JSON.stringify(next.map(w => [w.who, w.tasks, w.finished, w.improved, JSON.stringify(w.groups)]))] }]); } catch (e) { if (e instanceof Changed && turn < 3) continue; throw e; }
              return { view: leadersView(next, groupMinimum(kit)), taken: day };
            }
          },
        }),
        // The same protected answer for everyone, whatever else they may see. So comparing two people's pages tells nothing more.
        "review.repeats": action({
          who: "Anyone who may see totals, or may coach", input, async check(who, i) { const me = base.signedIn(who), m = await base.memberOf(me, i.project), kit = await base.hush(records.template(i.project)); if (!["totals", "coaching"].some(p => base.can(m, kit, p))) throw new NotForYou(); if (m.owner || base.can(m, kit, "coaching")) base.twoSteps(me); return { kit }; },
          async run({ kit }, i) {
            if (!(await base.on(i.project, "requests"))) return { repeats: [] };
            const rounds: Heard[] = [], asks = kit.collection?.supportRequests?.from; let by: string | undefined;
            for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NOT NULL AND stopped IS NULL ORDER BY released, rowid", [i.project])) {
              const c = await records.collection(id), forms = (await db.all<{ id: string; person: string | null; perspective: string | null }>("SELECT id, person, perspective FROM forms WHERE collection = ? AND state <> 'draft'", [id])).filter(f => !f.perspective || !asks || asks.includes(f.perspective)), asked = [], who = new Map(forms.map(f => [f.id, f.person ?? f.id]));
              for (const r of await db.all<{ form: string; details: string }>("SELECT form, details FROM requests WHERE form IN (SELECT id FROM forms WHERE collection = ?)", [id])) { const d = JSON.parse(r.details) as { item: string; type: string }; if (who.has(r.form)) asked.push({ item: d.item, type: d.type, who: who.get(r.form)! }); }
              by ??= c.groups?.[0]?.by; const place = c.groups?.find(g => g.by === by)?.name; rounds.push({ ...(place ? { place } : {}), people: [...who.values()], asked });
            }
            return { repeats: comingBack(rounds, groupMinimum(kit)).map(r => { const q = kit.items?.find(x => x.id === r.item); return { ...r, title: (q?.title as string | undefined) ?? q?.text ?? r.item }; }) };
          },
        }),
      },
    };
  },
} satisfies PartServer;

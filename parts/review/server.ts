// What needs a person, and totals for people who may see no names. Everything here comes from other parts. What they don't answer is simply not there.
import { groupMinimum, Shapes } from "../../engine/src/index.ts";
import { action, Changed, noNames, NotForYou } from "../../server/src/part.ts";
import type { Account, Base, PartServer, Statement } from "../../server/src/part.ts";
import { isDue, leadersView, nextMonth } from "./leaders.ts";
import type { Kept, PersonWork } from "./leaders.ts";
import { queue, REASONS } from "./queue.ts";
import type { ReviewSettings, Waiting } from "./queue.ts";
import { comingBack } from "./repeats.ts";
import type { Heard } from "./repeats.ts";

const { words, group } = Shapes, filled = (v: unknown): v is string => typeof v === "string" && v !== "", MOST = 500;
const soundLine = (w: any): w is Waiting => Boolean(w) && [w.about, w.title, w.opens].every(filled) && REASONS.includes(w.reason) && /^[a-z]+\/[\w\-/ >:.%]*$/i.test(w.opens) && [w.since, w.due].every(x => x === undefined || typeof x === "string");
const soundHeard = (h: any): h is Heard => Boolean(h) && [h.item, h.type, h.title, h.who].every(filled) && Array.isArray(h.places) && h.places.every((p: any) => filled(p?.by) && filled(p?.name));
interface Work { who: string; task: { id: string; status: string } }
const soundWork = (w: any): w is Work => Boolean(w) && [w.who, w.task?.id, w.task?.status].every(filled);

const SLOW = { seconds: 8 }; // a large project takes longer than the usual 3 seconds
export default {
  tables: {
    steps: [[
      // What the leaders' numbers were worked out from this month, one line for each person. No action ever gives a line out. They are in the backup, so a restore can't bring a second, different set of numbers for the same month.
      "CREATE TABLE review_people (project TEXT NOT NULL, person TEXT NOT NULL, batch INTEGER NOT NULL, done INTEGER NOT NULL, better INTEGER NOT NULL, PRIMARY KEY (project, person)) STRICT",
      "CREATE TABLE review_months (project TEXT NOT NULL PRIMARY KEY, taken TEXT NOT NULL, still INTEGER NOT NULL) STRICT", // still: 1 when the numbers stay as they are, for good
    ]],
    own: { review_people: { people: ["person"] }, review_months: {} },
  },
  open(base: Base) {
    const { db, records } = base, input = group({ "project!": words }), MAY = ["comparisons", "coaching", "team-reports", "plan:manage"];
    const reviewer = async (who: Account | null, i: { project: string }) => { const me = base.signedIn(who), m = await base.memberOf(me, i.project), kit = await base.hush(records.template(i.project)); if (!MAY.some(p => base.can(m, kit, p))) throw new NotForYou(); base.twoSteps(me); return { me, kit }; };
    const lines = async (me: Account, project: string, kit: Awaited<ReturnType<typeof reviewer>>["kit"]) => { const slow = new Set<string>(), s = kit.modules?.find(m => m.id === "review")?.settings as ReviewSettings | undefined, all = (await base.askAll<unknown>("review.waiting", { me, project }, { ...SLOW, late: part => slow.add(part) })).flatMap(x => (Array.isArray(x) ? x : [])); all.forEach(x => { if (filled(x?.slow)) slow.add(x.slow); }); return { lines: queue(all.filter(soundLine), Array.isArray(s?.order) ? s.order : []).slice(0, MOST), slow: [...slow] }; };
    // Both parts have to answer. If one can't, the earlier numbers stay, because "nobody got better" would be wrong.
    async function workNow(project: string, late: (part: string) => void): Promise<PersonWork[] | null> {
      const work = await base.ask<unknown[]>("plan.work", { project }, { ...SLOW, late }); if (!Array.isArray(work) || !work.every(soundWork)) return null;
      const better = await base.ask<unknown[]>("followup.improved", { project, tasks: work.map(w => w.task) }, { ...SLOW, late }); if (!Array.isArray(better)) return null;
      const yes = new Set(better), people = new Map<string, PersonWork>();
      for (const w of work) { const p = people.get(w.who) ?? { who: w.who, tasks: 0, finished: 0, improved: 0 }; people.set(w.who, p); p.tasks++; if (w.task.status === "completed") p.finished++; if (yes.has(w.task.id)) p.improved++; }
      return [...people.values()];
    }
    return {
      gives: noNames("review"),
      actions: {
        "review.queue": action({ who: "Those who may see results about others, or make plans. Each part answers only with what they may open", input, check: reviewer, run: ({ me, kit }, i) => lines(me, i.project, kit) }),
        "review.leaders": action({
          who: "Anyone who may see totals", input, check: (who, i) => base.may(who, i.project, "totals"),
          async run({ kit }, i) {
            const smallest = groupMinimum(kit), today = base.time(), kept = async (): Promise<Kept[]> => (await db.all<{ person: string; batch: number; done: number; better: number }>("SELECT person, batch, done, better FROM review_people WHERE project = ? ORDER BY batch, person", [i.project])).map(r => ({ who: r.person, batch: r.batch, done: r.done === 1, better: r.better === 1 }));
            const slow: string[] = [], month = async () => (await db.all<{ taken: string; still: number }>("SELECT taken, still FROM review_months WHERE project = ?", [i.project]))[0], show = async () => { const now = await month(); return { view: leadersView(await kept(), smallest), taken: now?.taken ?? null, still: now?.still === 1, slow }; };
            const was = await month(), work = was?.still !== 1 && isDue(was?.taken ?? null, today) ? await workNow(i.project, part => slow.push(part)) : null; if (!work) return show();
            const next = nextMonth(await kept(), work, smallest), save = async (list: Statement[]) => { try { await records.onlyIf("SELECT 1 WHERE COALESCE((SELECT taken || still FROM review_months WHERE project = ?), '') = ?", [i.project, was ? `${was.taken}${was.still}` : ""], list); } catch (e) { if (!(e instanceof Changed)) throw e; } }; // Changed: somebody else looked in the same second. Both see what is saved
            // Nothing is saved before the first group is large enough, so the first numbers come as soon as they can.
            if (next?.length) await save([{ sql: "DELETE FROM review_people WHERE project = ?", values: [i.project] }, { sql: "INSERT INTO review_people (project, person, batch, done, better) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?)", values: [i.project, JSON.stringify(next.map(k => [k.who, k.batch, k.done ? 1 : 0, k.better ? 1 : 0]))] }, { sql: "INSERT INTO review_months (project, taken, still) VALUES (?, ?, 0) ON CONFLICT (project) DO UPDATE SET taken = excluded.taken", values: [i.project, today] }]);
            else if (!next) await save([{ sql: "UPDATE review_months SET still = 1 WHERE project = ?", values: [i.project] }]);
            return show();
          },
        }),
        "review.repeats": action({
          who: "Those who may read requests for help. It looks only at the requests they may read", input, check: (who, i) => base.may(who, i.project, "coaching"),
          async run({ me }, i) { const slow: string[] = [], heard = await base.ask<unknown[]>("requests.read", { me, project: i.project }, { ...SLOW, late: part => slow.push(part) }); return { repeats: comingBack((heard ?? []).filter(soundHeard)), slow }; },
        }),
      },
    };
  },
} satisfies PartServer;

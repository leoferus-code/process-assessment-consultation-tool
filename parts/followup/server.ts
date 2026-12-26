// Looking again after the work is done. Every look and every decision is added, and none is ever changed.
import { isDay, Shapes } from "../../engine/src/index.ts";
import { action, hasRights, noNames, NotForYou, onlyGrows } from "../../server/src/part.ts";
import type { Account, Base, PartServer } from "../../server/src/part.ts";
import { corrected, decide, followUp, lookDay, newest, waiting } from "./followup.ts";
import type { Check, Decided, Followed } from "./followup.ts";

const { words, text, whole, group } = Shapes, LONGEST = 2000, MOST_CHECKS = 200;
interface Task extends Followed { text: string; plan: string; planName: string; collection: string | null; findings: string[]; today: string }
interface CheckRow { id: string; task: string; at: string; person: string | null; met: number | null; total: number | null; measure: string | null; collection: string | null; finding: string | null; note: string | null; side: string | null; was: string | null }
interface DecisionRow { task: string; check_id: string; decision: string; reason: string; look_on: string | null; at: string; person: string | null }
// What the plan says about a task. Anything that isn't put together as expected is left out.
const clean = (t: any): Task | null => { if (!t || typeof t.id !== "string" || typeof t.text !== "string" || typeof t.status !== "string") return null; const { goal, baseline, measure, finished, lookOn, findings, startTimes, doneAt, lastDoneAt, removed, ...rest } = t; return { ...rest, findings: Array.isArray(findings) ? findings.filter((x: unknown) => typeof x === "string") : [], ...(goal && typeof goal === "object" ? { goal } : {}), ...(baseline && typeof baseline === "object" ? { baseline } : {}), ...(typeof measure?.id === "string" && typeof measure.text === "string" ? { measure } : {}), ...(typeof finished === "string" ? { finished } : {}), ...(typeof lookOn === "string" ? { lookOn } : {}), startTimes: Array.isArray(startTimes) ? startTimes.filter((x: unknown) => typeof x === "string") : [], doneAt: typeof doneAt === "string" ? doneAt : null, lastDoneAt: typeof lastDoneAt === "string" ? lastDoneAt : null, removed: removed === true };  };

const SLOW = { seconds: 8 }; // a large project takes longer than the usual 3 seconds
export default {
  tables: {
    steps: [[
      "CREATE TABLE followup_checks (id TEXT PRIMARY KEY, project TEXT NOT NULL, task TEXT NOT NULL, at TEXT NOT NULL, person TEXT, met INTEGER, total INTEGER, measure TEXT, collection TEXT, finding TEXT, note TEXT, side TEXT, was TEXT) STRICT", "CREATE INDEX followup_checks_task ON followup_checks (task)", ...onlyGrows("followup_checks", ["id", "project", "task", "at", "met", "total", "measure", "collection", "finding", "note", "side", "was"]), // was: the start, the goal and the measure this look was compared with
      "CREATE TABLE followup_decisions (id TEXT PRIMARY KEY, project TEXT NOT NULL, task TEXT NOT NULL, check_id TEXT NOT NULL, decision TEXT NOT NULL, reason TEXT NOT NULL, look_on TEXT, at TEXT NOT NULL, person TEXT) STRICT", "CREATE INDEX followup_decisions_task ON followup_decisions (task)", ...onlyGrows("followup_decisions", ["id", "project", "task", "check_id", "decision", "reason", "look_on", "at"]),
    ]],
    own: { followup_checks: { people: ["person"] }, followup_decisions: { people: ["person"] } },
  },
  open(base: Base) {
    const { db, records, refuse } = base, taskIn = { "project!": words, "task!": words };
    const checkOf = (r: CheckRow): Check & { side: string | null; person: string | null } => ({ id: r.id, at: r.at, met: r.met, of: r.total, ...(r.measure ? { measure: JSON.parse(r.measure) } : {}), ...(r.collection ? { collection: r.collection } : {}), ...(r.finding ? { finding: r.finding } : {}), ...(r.note ? { note: r.note } : {}), side: r.side, person: r.person, ...(r.was ? { was: JSON.parse(r.was) } : {}) });
    const checksOf = async (project: string, task?: string) => { const out = new Map<string, ReturnType<typeof checkOf>[]>(); for (const r of await db.all<CheckRow>(`SELECT * FROM followup_checks WHERE project = ?${task ? " AND task = ?" : ""} ORDER BY rowid`, [project, ...(task ? [task] : [])])) out.set(r.task, [...(out.get(r.task) ?? []), checkOf(r)]); return out; };
    const decidedOf = async (project: string, task?: string) => { const out = new Map<string, (Decided & { person: string | null })[]>(); for (const r of await db.all<DecisionRow>(`SELECT * FROM followup_decisions WHERE project = ?${task ? " AND task = ?" : ""} ORDER BY rowid`, [project, ...(task ? [task] : [])])) out.set(r.task, [...(out.get(r.task) ?? []), { check: r.check_id, decision: r.decision as Decided["decision"], reason: r.reason, lookOn: r.look_on, at: r.at, by: r.person ?? "", person: r.person }]); return out; };
    // The plan decides who may follow a task up: those who may change the plan, and the one who was asked to look.
    const heard = async (me: Account, project: string, task?: string) => { const slow: string[] = [], got = await base.ask<unknown[]>("plan.followed", { me, project, ...(task ? { task } : {}) }, { ...SLOW, late: part => slow.push(part) }); return { tasks: (got ?? []).map(clean).filter(t => t !== null), slow }; };
    // An empty list because the plan was too slow would look as if there is nothing to do.
    const tasks = async (me: Account, project: string, task?: string) => { const got = await heard(me, project, task); return got.slow.length ? refuse("The plan took too long to answer. Nothing was changed. Try again in a moment.") : got.tasks; };
    const inside = async (who: Account | null, i: { project: string }) => { const me = base.signedIn(who); if (!hasRights(await base.memberOf(me, i.project))) throw new NotForYou(); return me; };
    const taskFor = async (who: Account | null, i: { project: string; task: string }) => { const me = await inside(who, i), t = (await tasks(me, i.project, i.task)).find(x => x.id === i.task); if (!t) throw new NotForYou(); return { me, t }; };
    const named = async (project: string, id: string | null) => (id ? await base.nameFor(project, id) : null);

    return {
      actions: {
        "followup.list": action({
          who: "Anyone in the project. It lists only the tasks they may follow up", input: group({ "project!": words }), check: inside,
          async run(me, i) { const checks = await checksOf(i.project), done = await decidedOf(i.project), rank = { decide: 0, "check-due": 1, "check-undated": 2, "check-planned": 3 }, out = (await tasks(me, i.project)).map(t => { const c = checks.get(t.id) ?? [], d = done.get(t.id) ?? [], a = followUp(t, c); return { id: t.id, text: t.text, plan: t.planName, status: t.status, lookOn: lookDay(t, d) ?? null, goal: a.goal, change: a.change, waits: waiting(t, c, d, t.today), closed: d.at(-1)?.decision === "close", looks: c.length, last: ((x: Check | null) => (x ? { met: x.met, of: x.of, at: x.at } : null))(newest(c)), removed: t.removed === true }; }).filter(t => t.looks || (!t.removed && (t.waits || t.status === "completed"))); return out.sort((a, b) => (a.waits ? rank[a.waits] : 9) - (b.waits ? rank[b.waits] : 9)); },
        }),
        "followup.read": action({
          who: "Those who may change the plan the task is in, and the one asked to check it", input: group(taskIn), check: taskFor,
          async run({ me, t }, i) {
            const checks = (await checksOf(i.project, t.id)).get(t.id) ?? [], done = (await decidedOf(i.project, t.id)).get(t.id) ?? [], slow: string[] = [], from = t.findings[0] ? await base.ask<{ title: string; says: string }>("findings.one", { me, project: i.project, finding: t.findings[0] }, { late: part => slow.push(part) }) : null;
            return { slow, task: { id: t.id, text: t.text, status: t.status, plan: t.plan, planName: t.planName, goal: t.goal ?? null, baseline: t.baseline ?? null, measure: t.measure ?? null, finished: t.finished ?? null, lookOn: lookDay(t, done) ?? null, removed: t.removed === true }, corrected: corrected(t, checks), answers: followUp(t, checks), waits: waiting(t, checks, done, t.today), from: from ? { title: from.title, says: from.says } : null,
              checks: await Promise.all(checks.map(async ({ person, ...c }) => ({ ...c, by: await named(i.project, person) }))), decided: await Promise.all(done.map(async ({ person, by: _b, ...d }) => ({ ...d, by: await named(i.project, person) }))) };
          },
        }),
        "followup.check": action({
          who: "Those who may change the plan the task is in, and the one asked to check it", note: "Added what was seen after a task", input: group({ ...taskIn, met: whole, of: whole, same: Shapes.yes, measure: text, collection: words, note: text, side: text }), check: taskFor,
          async run({ me, t }, i) {
            if (t.removed) refuse("This task was taken out of the plan. Put it back first.");
            if ((i.met === undefined) !== (i.of === undefined)) refuse("Fill in both numbers, or say that you couldn't tell."); if (i.met !== undefined && !(i.of > 0 && i.met >= 0 && i.met <= i.of && i.of <= 1e6)) refuse("The first number can't be larger than the second, and the second must be 1 or more.");
            if ([i.note, i.side, i.measure].some(x => x && x.length > LONGEST)) refuse(`Keep each answer under ${LONGEST} letters.`); if (((await checksOf(i.project, t.id)).get(t.id)?.length ?? 0) >= MOST_CHECKS) refuse(`One task can hold ${MOST_CHECKS} looks.`);
            // The page says if it was the same thing. The words then come from the task, so nobody can type a match.
            const other = i.measure?.trim(), measure = i.same === true && t.measure ? t.measure : other ? { id: `other ${other.toLowerCase().replace(/\s+/g, " ")}`, text: other } : null;
            if (i.collection) { const m = await base.memberOf(me, i.project), c = await base.hush(records.collection(i.collection)); if (c.project !== i.project || !c.released || !base.reaches(m, c, await base.seatsOf(me, c.id))) throw new NotForYou(); }
            const id = base.newId(); await db.batch([{ sql: "INSERT INTO followup_checks (id, project, task, at, person, met, total, measure, collection, finding, note, side, was) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", values: [id, i.project, t.id, base.time(), me.id, i.met ?? null, i.of ?? null, measure && JSON.stringify(measure), i.collection ?? null, i.collection ? t.findings[0] ?? null : null, i.note?.trim() || null, i.side?.trim() || null, JSON.stringify({ baseline: t.baseline, goal: t.goal, measure: t.measure })] }]); return { check: id };
          },
        }),
        "followup.decide": action({
          who: "Those who may change the plan the task is in, and the one asked to check it", note: "Decided what comes after a task", input: group({ ...taskIn, "check!": words, "decision!": words, "reason!": text, lookOn: words }), check: taskFor,
          async run({ me, t }, i) {
            if (t.removed) refuse("This task was taken out of the plan. Put it back first.");
            const checks = (await checksOf(i.project, t.id)).get(t.id) ?? [], wrong = decide(followUp(t, checks), i.decision, i.reason); if (wrong) refuse(wrong);
            if (i.lookOn !== undefined && (i.decision === "close" || !isDay(i.lookOn) || i.lookOn < t.today)) refuse(i.decision === "close" ? "A closed task has no day to look again." : "Choose a day from today on.");
            // A newer look may say something else. So a decision counts only for the newest one, checked in the same step.
            if (newest(checks)?.id !== i.check) refuse("Somebody added a newer look in the meantime. Read it first, then decide.");
            await records.onlyIf("SELECT 1 WHERE (SELECT COUNT(*) FROM followup_checks WHERE task = ?) = ?", [t.id, checks.length], [{ sql: "INSERT INTO followup_decisions (id, project, task, check_id, decision, reason, look_on, at, person) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", values: [base.newId(), i.project, t.id, i.check, i.decision, i.reason.trim(), i.lookOn ?? null, base.time(), me.id] }]);
          },
        }),
      },
      gives: {
        ...noNames("followup"),
        "review.waiting": async ({ me, project }: { me: Account; project: string }) => { const checks = await checksOf(project), done = await decidedOf(project), got = await heard(me, project); if (got.slow.length) return got.slow.map(slow => ({ slow })); return got.tasks.flatMap(t => { const c = checks.get(t.id) ?? [], d = done.get(t.id) ?? [], w = waiting(t, c, d, t.today); return !w || w === "check-planned" ? [] : [{ about: `task ${t.id}`, title: t.text, reason: w === "decide" ? (followUp(t, c).goal === "missed" ? "goal-missed" : "decide") : "check-due", since: w === "decide" ? newest(c)!.at : lookDay(t, d) ?? t.finished, opens: `act/followup/${t.id}` }]; }); },
        // Which tasks have evidence that something got better. A start that was written or changed afterward doesn't count here. For totals that are protected before anybody sees them. It never goes to a page.
        "followup.improved": async ({ project, tasks: list }: { project: string; tasks: unknown[] }) => { const checks = await checksOf(project); return (Array.isArray(list) ? list : []).map(clean).filter(t => t !== null).filter(t => followUp(t, checks.get(t.id) ?? []).change === "better" && !corrected(t, checks.get(t.id) ?? [])).map(t => t.id); },
      },
    };
  },
} satisfies PartServer;

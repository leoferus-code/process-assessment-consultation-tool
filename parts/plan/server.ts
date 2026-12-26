// Plans and tasks. Every change keeps the version before it, and two people who work at the same time lose nothing.
import { isDay, isTime, isZone, momentOf, Shapes } from "../../engine/src/index.ts";
import type { Problem, Template } from "../../engine/src/index.ts";
import { action, Changed, hasRights, NeedsTwoSteps, NotForYou, onlyGrows, Refused, WITH_RIGHTS } from "../../server/src/part.ts";
import type { Account, Base, PartServer, Statement } from "../../server/src/part.ts";
import { libraryFor, presetsOf, settingsOf } from "./library.ts";
import { answerDraft, byDate, checkTask, dueOf, forOwner, fromSaved, inPlan, lookAgain, mergeTask, MOST_TASKS, placeAfter, STATUSES, whatMoved } from "./plan.ts";
import type { Clash, Plan, Task, TaskFields } from "./plan.ts";
import { dueState, momentFor } from "./time.ts";
import type { PlanEvent } from "./time.ts";

const { words, text, whole, free, oneOf, list, group } = Shapes, EVENTS = list(group({ "id!": words, "label!": words, "day!": words, time: words }));
interface PlanRow { id: string; project: string; collection: string | null; name: string; zone: string; events: string; revision: number }
interface TaskRow { id: string; project: string; plan: string; owner_person: string | null; reviewer_person: string | null; due: string | null; due_time: string | null; due_second: number; finished: string | null; removed: number; revision: number; changed: string; body: string }
const TASK = ["id", "project", "plan", "owner_person", "reviewer_person", "due", "due_time", "due_second", "finished", "removed", "revision", "changed", "body"], VERSION = ["project", "task", "revision", "at", "by_person", "owner_person", "reviewer_person", "moved", "body"];
const MOST_EVENTS = 20, MOST_PLANS = 200, LONGEST = 2000;

// A page makes new ids for the same tasks each time somebody presses. Those, and their places in the list, don't make it another request.
function sameAsked({ once: _o, ...i }: Record<string, any>): unknown {
  const ids = new Map([...(i.tasks ?? []), ...(i.add ?? [])].flatMap((t: any, n) => (typeof t?.id === "string" ? [[t.id, `new ${n}`] as const] : []))), plain = (t: any) => (t && typeof t === "object" && !Array.isArray(t) ? { ...t, id: undefined, order: undefined, ...(Array.isArray(t.needs) ? { needs: t.needs.map((x: any) => ids.get(x) ?? x) } : {}) } : t);
  const sorted = (v: any): any => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
  return sorted({ ...i, ...(i.tasks ? { tasks: i.tasks.map(plain) } : {}), ...(i.add ? { add: i.add.map(plain) } : {}) });
}
const SLOW = { seconds: 10 }; // a large project takes longer than the usual 3 seconds
export default {
  tables: {
    steps: [[
      "CREATE TABLE plan_plans (id TEXT PRIMARY KEY, project TEXT NOT NULL, collection TEXT, name TEXT NOT NULL, zone TEXT NOT NULL, events TEXT NOT NULL, revision INTEGER NOT NULL, made TEXT NOT NULL, by_person TEXT) STRICT", "CREATE INDEX plan_plans_project ON plan_plans (project)",
      "CREATE UNIQUE INDEX plan_plans_round ON plan_plans (collection)", // everyone in the talk about one round shares one plan
      // The ids of people are only in their own columns, never inside "body". So moving somebody to a new account reaches them all.
      "CREATE TABLE plan_tasks (id TEXT PRIMARY KEY, project TEXT NOT NULL, plan TEXT NOT NULL, owner_person TEXT, reviewer_person TEXT, due TEXT, due_time TEXT, due_second INTEGER NOT NULL, finished TEXT, removed INTEGER NOT NULL, revision INTEGER NOT NULL, changed TEXT NOT NULL, body TEXT NOT NULL) STRICT",
      // due_second: when the clock goes back, an hour comes twice. 1: the second time
      "CREATE INDEX plan_tasks_plan ON plan_tasks (plan)", "CREATE INDEX plan_tasks_owner ON plan_tasks (owner_person)",
      "CREATE TABLE plan_versions (project TEXT NOT NULL, task TEXT NOT NULL, revision INTEGER NOT NULL, at TEXT NOT NULL, by_person TEXT, owner_person TEXT, reviewer_person TEXT, moved TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (task, revision)) STRICT", ...onlyGrows("plan_versions", ["project", "task", "revision", "at", "moved", "body"]),
      // A page that gets no answer sends the same request again. Its key makes sure that it counts once. A key belongs to one person and one plan. "asked": a fingerprint of the request. "said": what came of it, in words.
      "CREATE TABLE plan_once (project TEXT NOT NULL, plan TEXT NOT NULL, person TEXT NOT NULL, key TEXT NOT NULL, asked TEXT NOT NULL, result TEXT NOT NULL, said TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (project, plan, person, key)) STRICT",
    ]],
    own: { plan_once: { people: ["person"] }, plan_plans: { people: ["by_person"] }, plan_tasks: { people: ["owner_person", "reviewer_person"] }, plan_versions: { people: ["by_person", "owner_person", "reviewer_person"] } },
  },
  open(base: Base) {
    const { db, records, refuse } = base;
    const planOf = (r: PlanRow) => ({ id: r.id, project: r.project, collection: r.collection, name: r.name, zone: r.zone, events: JSON.parse(r.events) as PlanEvent[], revision: r.revision });
    type P = ReturnType<typeof planOf>;
    const taskOf = (r: TaskRow): Task => ({ ...(JSON.parse(r.body) as TaskFields), ...(r.owner_person ? { owner: { person: r.owner_person } } : {}), ...(r.reviewer_person ? { reviewer: r.reviewer_person } : {}), ...(r.removed ? { removed: true } : {}), id: r.id, revision: r.revision });
    const fieldsOf = ({ id: _i, revision: _r, ...f }: Task): TaskFields => f, today = (zone: string) => momentOf(base.now(), zone).day;
    const rowsOf = (plan: string) => db.all<TaskRow>("SELECT * FROM plan_tasks WHERE plan = ? ORDER BY rowid", [plan]);
    const planRow = async (id: string) => { const [r] = await db.all<PlanRow>("SELECT * FROM plan_plans WHERE id = ?", [id]); return r ? planOf(r) : null; };
    const row = async (project: string, id: string) => (await db.all<TaskRow>("SELECT * FROM plan_tasks WHERE id = ? AND project = ?", [id, project]))[0];
    const shown = (r: TaskRow, zone: string) => { const t = taskOf(r), due = r.due ? { day: r.due, ...(r.due_time ? { time: r.due_time } : {}), ...(r.due_second ? { second: true as const } : {}) } : null; return { ...t, due, state: t.status === "completed" || t.status === "stopped" ? ("none" as const) : dueState(due, base.now(), zone), finished: r.finished }; };

    // ---------- Who ----------
    interface Seen { me: Account; project: string; kit: Template; wide: boolean } // wide: may see everybody's name, to give out tasks
    // A plan about one round opens with that round: for those who may coach these people, and for the people it is about. Any other plan opens for those who make plans.
    async function entry(me: Account, project: string, collection: string | null): Promise<Seen> {
      const m = await base.memberOf(me, project), kit = await base.hush(records.template(project)), manage = base.can(m, kit, "plan:manage");
      if (!collection) { if (!manage) throw new NotForYou(); base.twoSteps(me); return { me, project, kit, wide: true }; }
      const c = await base.hush(records.collection(collection)), seats = await base.seatsOf(me, c.id), two = Boolean(c.kit.comparison);
      if (c.project !== project || !c.released || c.stopped) throw new NotForYou();
      if (base.reaches(m, c, seats) && (two ? base.can(m, kit, "coaching") : manage)) { base.twoSteps(me); return { me, project, kit, wide: manage }; }
      if (two && base.tookPart(seats) && base.can(m, kit, "own-coaching")) return { me, project, kit, wide: false };
      throw new NotForYou();
    }
    type Open = Seen & { p: P };
    const planner = async (who: Account | null, project: string, id: string): Promise<Open> => { const me = base.signedIn(who); await base.memberOf(me, project); const p = await planRow(id); if (!p || p.project !== project) throw new NotForYou(); return { ...(await entry(me, project, p.collection)), p }; };
    const plannerOf = async (who: Account | null, project: string, id: string) => { const me = base.signedIn(who); await base.memberOf(me, project); const t = await row(project, id); if (!t) throw new NotForYou(); return { ...(await planner(me, project, t.plan)), t }; };
    const quietly = async <T>(work: Promise<T>): Promise<T | null> => { try { return await work; } catch (e) { if (e instanceof NotForYou || e instanceof NeedsTwoSteps) return null; throw e; } };
    // Somebody who left the project, or who has no rights in it after a restore, has no tasks here.
    const inIt = async (me: Account, project: string) => { const m = await quietly(base.memberOf(me, project)); return m !== null && hasRights(m); };
    // A round that was opened again takes its plan along: nobody reads it or its tasks, until the results are out once more.
    const isOut = async (p: P) => { if (!p.collection) return true; const c = await records.collection(p.collection).catch(() => null); return Boolean(c?.released) && !c!.stopped; };
    const mine = async (me: Account, project: string, id: string) => { const t = await row(project, id), p = t && !t.removed && t.owner_person === me.id && (await inIt(me, project)) ? await planRow(t.plan) : null; return p && (await isOut(p)) ? t! : null; };
    const plansFor = async (me: Account, project: string): Promise<P[]> => { const out: P[] = []; for (const r of await db.all<PlanRow>("SELECT * FROM plan_plans WHERE project = ? ORDER BY rowid DESC", [project])) if (await quietly(entry(me, project, r.collection))) out.push(planOf(r)); return out; };
    async function owned(person: string, project: string) { const out: { r: TaskRow; p: P }[] = []; for (const r of await db.all<TaskRow>("SELECT * FROM plan_tasks WHERE owner_person = ? AND project = ? AND removed = 0 ORDER BY rowid", [person, project])) { const p = await planRow(r.plan); if (p && (await isOut(p))) out.push({ r, p }); } return out; }
    const member = async (who: Account | null, i: { project: string }) => { const me = base.signedIn(who); if (!(await inIt(me, i.project))) throw new NotForYou(); return me; };

    // ---------- Saving ----------
    interface Change { id: string; before: TaskRow | null; next: TaskFields }
    const insert = (table: string, columns: string[], rows: unknown[][], end = ""): Statement[] => { // many lines travel as one value, because a cloud database limits how many commands one request may hold
      const out: Statement[] = []; let some: string[] = [], size = 0;
      const flush = () => { if (some.length) out.push({ sql: `INSERT INTO ${table} (${columns.join(", ")}) SELECT ${columns.map((_, n) => `json_extract(value, '$[${n}]')`).join(", ")} FROM json_each(?) WHERE true ORDER BY key${end}`, values: [`[${some.join(",")}]`] }); some = []; size = 0; };
      for (const r of rows) { const line = JSON.stringify(r); if (some.length && size + line.length > 400_000) flush(); some.push(line); size += line.length; }
      flush(); return out;
    };
    // All of them, or none. Each task keeps its earlier version. If somebody saved one of them a moment ago, nothing happens, and the caller looks again.
    async function put(p: P, changes: Change[], me: Account, more: Statement[] = []): Promise<void> {
      const at = base.time(), tasks: unknown[][] = [], versions: unknown[][] = [];
      for (const { id, before, next } of changes) {
        const { owner, reviewer, removed, ...rest } = next, body = { ...rest, ...(owner?.name ? { owner } : {}) }, due = dueOf(next, p), revision = (before?.revision ?? 0) + 1, finished = next.status === "completed" ? before?.finished ?? today(p.zone) : null, people = [owner?.person ?? null, reviewer ?? null];
        const moved = !before ? ["added"] : [...whatMoved(fieldsOf(taskOf(before)), next), ...(before.due !== (due?.day ?? null) || before.due_time !== (due?.time ?? null) || before.due_second !== (due?.second ? 1 : 0) ? ["date"] : [])];
        tasks.push([id, p.project, p.id, ...people, due?.day ?? null, due?.time ?? null, due?.second ? 1 : 0, finished, removed ? 1 : 0, revision, at, JSON.stringify(body)]);
        versions.push([p.project, id, revision, at, me.id, ...people, JSON.stringify(moved), JSON.stringify({ ...body, ...(removed ? { removed } : {}) })]);
      }
      const known = changes.filter(c => c.before).map(c => [c.id, c.before!.revision]);
      await records.onlyIf("SELECT 1 FROM plan_plans WHERE id = ? AND revision = ? AND (SELECT COUNT(*) FROM plan_tasks t JOIN json_each(?) j ON t.id = json_extract(j.value, '$[0]') AND t.revision = json_extract(j.value, '$[1]')) = ?", [p.id, p.revision, JSON.stringify(known), known.length],
        [...more, ...insert("plan_tasks", TASK, tasks, ` ON CONFLICT (id) DO UPDATE SET ${TASK.slice(3).map(c => `${c} = excluded.${c}`).join(", ")}`), ...insert("plan_versions", VERSION, versions)]);
    }
    // Somebody else may save in the same second. Then PACT reads again and puts both together again.
    async function again<T>(seen: { p: P }, work: (p: P) => Promise<T>): Promise<T> { for (let turn = 0; ; turn++) { const p = turn ? await planRow(seen.p.id) : seen.p; if (!p) throw new NotForYou(); try { return await work(p); } catch (e) { if (!(e instanceof Changed) || turn >= 5) throw e; } } }
    // The same request twice counts once. The second one gets the answer of the first.
    // If the first one arrived without an answer, and somebody changed the form before they pressed again, that is another request. Then PACT says what is there already, and adds nothing.
    interface Once { project: string; once?: string; plan?: string }
    async function once<T>(me: Account, what: string, i: Once, next: string, work: (keep: (result: T, said: string) => Statement[]) => Promise<T>): Promise<T> {
      if (!i.once) return work(() => []);
      const at = [i.project, i.plan ?? "", me.id, i.once], asked = await base.fingerprint(JSON.stringify([what, sameAsked(i)]));
      const before = async (): Promise<T | null> => { const [r] = await db.all<{ asked: string; result: string; said: string }>("SELECT asked, result, said FROM plan_once WHERE project = ? AND plan = ? AND person = ? AND key = ?", at); if (!r) return null; const result = JSON.parse(r.result) as T, out = await takenOut((result as { tasks?: string[] }).tasks ?? []); if (r.asked !== asked) refuse(`Your first try did arrive. ${out?.said ?? r.said} What you changed after that isn't saved yet. ${next}`); if (out) refuse(`Your first try did arrive. ${out.said} ${out.all ? `Press the button again to add ${out.one ? "it" : "them"} again, or press Cancel to look at the plan.` : "The rest is still there. Press Cancel to look at the plan. There you can put it back, under \"Taken out\"."}`); return result; }, was = await before();
      if (was) return was;
      try { return await work((result, said) => [{ sql: "INSERT INTO plan_once (project, plan, person, key, asked, result, said, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", values: [...at, asked, JSON.stringify(result), said, base.time()] }]); } catch (e) { const other = await before(); if (other) return other; throw e; }
    }
    // Tasks from a first try that somebody took out in the meantime. "Added" would be wrong then.
    const takenOut = async (ids: string[]) => { const gone = ids.length ? (await db.all<TaskRow>("SELECT * FROM plan_tasks WHERE removed = 1 AND id IN (SELECT value FROM json_each(?)) ORDER BY rowid", [JSON.stringify(ids)])).map(r => `"${taskOf(r).text}"`) : [], one = gone.length === 1; return gone.length ? { all: gone.length === ids.length, one, said: `${gone.slice(0, 3).join(", ")}${gone.length > 3 ? `, and ${gone.length - 3} more` : ""} ${one ? "was" : "were"} added, and somebody took ${one ? "it" : "them"} out since.` } : null; };
    const inPlanNow = (made: Change[]) => `${made.length === 1 ? "This task is" : "These tasks are"} in the plan now: ${made.slice(0, 3).map(c => `"${c.next.text}"`).join(", ")}${made.length > 3 ? `, and ${made.length - 3} more` : ""}.`, PRESS = "Press the button again to add this too, or press Cancel to look at the plan.";
    const sound = (list: Problem[]) => { if (list.length) throw new Refused(list); };
    const inside = async (project: string, t: TaskFields) => { for (const id of [t.owner?.person, t.reviewer]) if (id !== undefined && !(await base.nameFor(project, id)) && !(await db.all("SELECT 1 FROM members WHERE project = ? AND account = ?", [project, id])).length) refuse("This person isn't in the project."); };
    // Advice from a finding needs a source. The part that knows findings answers. When nobody can, the link to the finding is left out.
    async function linked(me: Account, project: string, t: TaskFields): Promise<TaskFields> {
      const ids: string[] = [], plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), { findings = [], ...rest } = t;
      let slow = false; for (const f of findings) { const got = await base.ask<{ id: string; next: string | null; usable: boolean }>("findings.keep", { me, project, finding: f }, { ...SLOW, late: () => { slow = true; } }); if (slow) refuse("The finding behind this task took too long to answer. Nothing was saved. Try again in a moment."); if (!got) continue; if (got.next && !got.usable && plain(got.next) === plain(t.text)) refuse("This advice names no source yet. Add where it comes from first, or write the task in your own words."); if (!ids.includes(got.id)) ids.push(got.id); }
      return ids.length ? { ...rest, findings: ids } : rest;
    }
    const asFields = (v: unknown): TaskFields => { if (!v || typeof v !== "object" || Array.isArray(v)) return refuse("A task must be a group of settings."); const o = { ...(v as Record<string, unknown>) }; for (const k of ["id", "revision", "due", "state", "finished"]) delete o[k]; return o as unknown as TaskFields; };
    async function fresh(seen: Seen, p: P, given: unknown[]): Promise<Change[]> {
      if (!given.length || given.length > MOST_TASKS) refuse(`Add from 1 to ${MOST_TASKS} tasks at a time.`);
      const now = (await rowsOf(p.id)).map(taskOf); if (now.length + given.length > MOST_TASKS) refuse(`One plan can hold ${MOST_TASKS} tasks.`);
      // Tasks that come together may wait for each other, by the ids they were sent with.
      const last = Math.max(0, ...now.map(t => t.order)), ids = new Map<string, string>(), made = given.map((g, n) => { const id = base.newId(), was = (g as { id?: unknown } | null)?.id; if (typeof was === "string") ids.set(was, id); const { original: _o, history: _h, removed: _r, ...f } = asFields(g); return { id, f: { ...f, order: last + n + 1, status: f.status ?? "open" } }; });
      const all = made.map(({ id, f }) => ({ id, f: Array.isArray(f.needs) ? { ...f, needs: f.needs.map(x => ids.get(x) ?? x) } : f })), tasks = [...now, ...all.map(({ id, f }) => ({ ...f, id, revision: 0 }))], out: Change[] = [];
      for (const { id, f } of all) { sound(checkTask(f, { ...p, tasks }, id)); await inside(seen.project, f); out.push({ id, before: null, next: await linked(seen.me, seen.project, f) }); }
      return out;
    }
    // My changes and what is saved now, put together and checked again.
    async function change(seen: Seen, p: P, id: string, was: unknown, want: unknown): Promise<{ change: Change; clashes: Clash[]; same: boolean }> {
      const all = await rowsOf(p.id), before = all.find(r => r.id === id); if (!before) throw new NotForYou();
      // Where a task came from, and which drafts were offered, is PACT's own record. A page can't rewrite it.
      const now = fieldsOf(taskOf(before)), own = (v: TaskFields): TaskFields => { const { origin: _a, original: _b, history: _c, ...rest } = v; return { ...rest, origin: now.origin, ...(now.original !== undefined ? { original: now.original } : {}), ...(now.history ? { history: now.history } : {}) }; };
      const { value, clashes } = mergeTask(own(asFields(was)), own(asFields(want)), now); sound(checkTask(value, { ...p, tasks: all.filter(r => !r.removed || r.id === id || value.needs?.includes(r.id)).map(taskOf) }, id)); await inside(seen.project, value);
      const next = JSON.stringify(value.findings) === JSON.stringify(now.findings) ? value : await linked(seen.me, seen.project, value);
      return { change: { id, before, next }, clashes, same: !whatMoved(now, next).length };
    }
    // Somebody may be in the project without a name in it, such as the one who made it. Whoever gives out tasks sees their address, as in the list of people. Others only read that it is somebody.
    const nameOf = async (project: string, id: string, wide: boolean) => { const name = await base.nameFor(project, id); if (name) return name; const [m] = await db.all<{ email: string }>("SELECT email FROM members WHERE project = ? AND account = ?", [project, id]); return !m ? "Somebody who left the project" : wide ? m.email : "Somebody in this project"; };
    const named = async (project: string, ids: (string | null)[], wide: boolean): Promise<Record<string, string>> => Object.fromEntries(await Promise.all([...new Set(ids.filter(x => x !== null))].map(async id => [id, await nameOf(project, id, wide)])));
    const goodDates = (events: PlanEvent[], zone: string) => {
      if (!isZone(zone)) refuse("PACT doesn't know this time zone."); if (!events.length || events.length > MOST_EVENTS) refuse(`A plan has from 1 to ${MOST_EVENTS} starts.`); if (new Set(events.map(e => e.id)).size !== events.length) refuse("Two starts have the same id.");
      for (const e of events) { if (!isDay(e.day)) refuse(`"${e.label}" needs a real date, such as 2026-12-31.`); if (e.time !== undefined && !isTime(e.time)) refuse(`"${e.label}" needs a real time, such as 14:30.`); }
    };
    // When the starting number or the measure was written or changed, and when the work was finished for the first and for the last time. Following up needs both, to see if a start was made to fit.
    async function startsOf(project: string, task?: string): Promise<Map<string, { startTimes: string[]; doneAt: string | null; lastDoneAt: string | null }>> {
      const out = new Map<string, { startTimes: string[]; doneAt: string | null; lastDoneAt: string | null; last: string; was: string }>();
      for (const v of await db.all<{ task: string; at: string; start: string | null; measure: string | null; status: string }>(`SELECT task, at, json_extract(body, '$.baseline') AS start, json_extract(body, '$.measure') AS measure, json_extract(body, '$.status') AS status FROM plan_versions WHERE project = ?${task ? " AND task = ?" : ""} ORDER BY task, revision`, [project, ...(task ? [task] : [])])) { const x = out.get(v.task) ?? { startTimes: [], doneAt: null, lastDoneAt: null, last: "", was: "" }, now = `${v.start ?? ""} ${v.measure ?? ""}`; if (now !== x.last && now.trim()) x.startTimes.push(v.at); x.last = now; if (v.status === "completed") { x.doneAt ??= v.at; if (x.was !== "completed") x.lastDoneAt = v.at; } x.was = v.status; out.set(v.task, x); }
      return new Map([...out].map(([id, { last: _l, was: _w, ...x }]) => [id, x]));
    }
    // What following up needs to know about one task.
    const followed = (r: TaskRow, p: P, since: Awaited<ReturnType<typeof startsOf>>) => { const t = taskOf(r); return { id: t.id, text: t.text, plan: p.id, planName: p.name, collection: p.collection, status: t.status, goal: t.goal ?? null, baseline: t.baseline ?? null, measure: t.measure ?? null, finished: r.finished, lookOn: r.finished ? lookAgain(t, { day: r.finished }, p.zone)?.day ?? null : null, findings: t.findings ?? [], today: today(p.zone), removed: r.removed === 1, ...since.get(t.id) }; };
    // For a plan about one round: only those who can open that round, and the people it is about. Somebody from another place doesn't fit.
    async function reaching(project: string, collection: string): Promise<Set<string>> { const c = await records.collection(collection), out = new Set<string>(); for (const { account } of await db.all<{ account: string }>(`SELECT m.account FROM members m WHERE m.project = ? AND ${WITH_RIGHTS}`, [project])) { const who = { id: account } as Account; if (base.reaches(await base.memberOf(who, project), c, await base.seatsOf(who, c.id))) out.add(account); } return out; }
    // Everything the page of one plan shows.
    async function page(seen: Seen, p: P) {
      const { kit, wide } = seen, rows = p.id ? await rowsOf(p.id) : [], s = settingsOf(kit), round = p.collection ? await records.collection(p.collection) : null;
      const talk = p.collection ? await db.all<{ id: string; name: string; account: number }>(`SELECT DISTINCT p.id, p.name, m.account IS NOT NULL AS account FROM forms f JOIN people p ON p.project = ? AND p.id = f.person LEFT JOIN members m ON m.project = p.project AND m.account = p.id AND ${WITH_RIGHTS} WHERE f.collection = ? AND f.perspective IS NOT NULL ORDER BY 2`, [seen.project, p.collection]) : [];
      const people = wide ? await db.all<{ id: string; name: string; account: number }>(`SELECT p.id, p.name, m.account IS NOT NULL AS account FROM people p LEFT JOIN members m ON m.project = p.project AND m.account = p.id AND ${WITH_RIGHTS} WHERE p.project = ? UNION SELECT m.account, m.email, 1 FROM members m WHERE m.project = ? AND ${WITH_RIGHTS} AND NOT EXISTS (SELECT 1 FROM people p WHERE p.project = m.project AND p.id = m.account) ORDER BY 2`, [seen.project, seen.project]) : talk;
      const near = wide && p.collection ? await reaching(seen.project, p.collection) : null, inTalk = new Set(talk.map(x => x.id)), fits = (x: { id: string }) => !near || near.has(x.id) || inTalk.has(x.id);
      // What somebody saw after a task was done. The part that follows up knows it. Without it, the plan only says that the work is done.
      const slow: string[] = [], over = rows.filter(r => !r.removed && r.finished), since = over.length ? await startsOf(seen.project) : new Map(), helped = (over.length ? await base.ask<Record<string, unknown>>("followup.latest", { project: seen.project, tasks: over.map(r => followed(r, p, since)) }, { late: part => slow.push(part) }) : null) ?? {};
      return { plan: { ...p, round: round?.label ?? null }, tasks: byDate(inPlan(rows.map(r => shown(r, p.zone)))), talk: talk.filter(x => x.account === 1).map(x => x.name), noAccount: talk.filter(x => x.account !== 1).map(x => x.name), helped, slow, removed: rows.filter(r => r.removed).map(r => shown(r, p.zone)), names: await named(seen.project, rows.flatMap(r => [r.owner_person, r.reviewer_person]), wide), people: people.filter(fits).map(x => ({ id: x.id, name: x.id === seen.me.id ? `${seen.me.name || x.name} (you)` : x.name, account: x.account === 1 })).sort((a, b) => Number(b.id === seen.me.id) - Number(a.id === seen.me.id)), library: libraryFor(kit), presets: presetsOf(kit), fields: s.fields ?? [], owners: (kit.actions as { owners?: string[] } | undefined)?.owners ?? [], starts: s.events ?? [], today: today(p.zone) };
    }
    const dated = async (r: TaskRow) => ({ id: r.id, project: r.project, text: taskOf(r).text, day: r.due, time: r.due_time, second: r.due_second === 1, zone: (await planRow(r.plan))!.zone, revision: r.revision, changed: r.changed, status: taskOf(r).status });
    const taskIn = { "project!": words, "task!": words }, planIn = { "project!": words, "plan!": words };

    return {
      actions: {
        "plan.list": action({
          who: "Anyone in the project. It lists only the plans they may open", input: group({ "project!": words }), check: member,
          async run(me, i) { const plans = []; for (const p of await plansFor(me, i.project)) { const tasks = (await rowsOf(p.id)).filter(r => !r.removed).map(r => shown(r, p.zone)); plans.push({ id: p.id, name: p.name, collection: p.collection, tasks: tasks.length, finished: tasks.filter(t => t.status === "completed").length, late: tasks.filter(t => t.state === "late").length }); } return { start: Boolean(await quietly(entry(me, i.project, null))), plans }; },
        }),
        "plan.start": action({
          who: "Those who may make plans. For one round: those who may coach these people, and the people it is about, once the results are out", note: "Started a plan", input: group({ "project!": words, "name!": words, "zone!": words, "day!": words, time: words, label: words, collection: words, once: words }), check: (who, i) => entry(base.signedIn(who), i.project, i.collection ?? null),
          run: (seen, i) => once(seen.me, "start", i as Once, i.collection ? "Press the button again to open it. You can change its name and its dates there." : "Press the button again to start this one too. Or load the page again to see the first one.", async keep => {
            const events: PlanEvent[] = [{ id: "start", label: i.label ?? "The start", day: i.day, ...(i.time ? { time: i.time } : {}) }], id = base.newId(), collection: string | null = i.collection ?? null; goodDates(events, i.zone); if (i.name.length > 200) refuse("Keep the name under 200 letters.");
            const there = async () => (collection ? (await db.all<{ id: string }>("SELECT id FROM plan_plans WHERE collection = ?", [collection]))[0]?.id : undefined), one = await there(); if (one) return { plan: one };
            if ((await db.all("SELECT 1 FROM plan_plans WHERE project = ?", [i.project])).length >= MOST_PLANS) refuse(`One project can hold ${MOST_PLANS} plans.`);
            // Two people in one talk may start the shared plan at the same moment. There is only ever one.
            try { await db.batch([{ sql: "INSERT INTO plan_plans (id, project, collection, name, zone, events, revision, made, by_person) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)", values: [id, i.project, collection, i.name.trim(), i.zone, JSON.stringify(events), base.time(), seen.me.id] }, ...keep({ plan: id }, `The plan "${i.name.trim()}" is there now.`)]); } catch (e) { const other = await there(); if (other) return { plan: other }; throw e; }
            // What was agreed before plans existed comes along.
            if (collection) { const findings = new Set((await records.notes(i.project, "finding")).filter(f => f.collection === collection).map(f => f.id)), old = (await records.notes(i.project, "action")).filter(a => findings.has(a.finding)); if (old.length) await put((await planRow(id))!, await Promise.all(old.map(async (a, n) => ({ id: base.newId(), before: null, next: fieldsOf(fromSaved(a as never, await records.history(a.id), n + 1)) }))), seen.me); }
            return { plan: id };
          }),
        }),
        "plan.read": action({
          who: "Those who may change this plan", input: group(planIn), check: (who, i) => planner(who, i.project, i.plan),
          run: seen => page(seen, seen.p),
        }),
        // Everything the form for a first task needs, before there is a plan. Nothing is saved.
        "plan.blank": action({
          who: "Those who may start a plan. The same people as for plan.start", input: group({ "project!": words, "zone!": words, collection: words }), check: (who, i) => entry(base.signedIn(who), i.project, i.collection ?? null),
          run: async (seen, i) => { if (!isZone(i.zone)) refuse("PACT doesn't know this time zone."); return page(seen, { id: "", project: i.project, collection: i.collection ?? null, name: "", zone: i.zone, events: [{ id: "start", label: "The start", day: today(i.zone) }], revision: 0 }); },
        }),
        // Which findings already led to a task, so the page with the findings can say it.
        "plan.made": action({
          who: "Anyone in the project. Only from the plans they may open", input: group({ "project!": words }), check: member,
          async run(me, i) { const made: { finding: string; plan: string; task: string; text: string }[] = []; for (const p of await plansFor(me, i.project)) for (const r of await rowsOf(p.id)) if (!r.removed) { const t = taskOf(r); for (const finding of t.findings ?? []) made.push({ finding, plan: p.id, task: t.id, text: t.text }); } return { made }; },
        }),
        "plan.makers": action({ who: "Anyone in the project. It names roles, never people", input: group({ "project!": words }), check: member, run: async (_, i) => { const kit = await records.template(i.project); return { roles: (kit.privacy?.access ?? []).filter(a => (a.may ?? []).includes("plan:manage")).map(a => kit.organization?.roles?.find(r => r.id === a.role)?.label ?? a.role) }; } }),
        "plan.events": action({
          who: "Those who may change this plan", note: "Changed the dates of a plan", input: group({ ...planIn, "name!": words, "zone!": words, "events!": EVENTS, "revision!": whole }), check: (who, i) => planner(who, i.project, i.plan),
          async run({ p, me }, i) {
            if (p.revision !== i.revision) throw new Changed(); goodDates(i.events, i.zone); if (i.name.length > 200) refuse("Keep the name under 200 letters.");
            const next: P = { ...p, zone: i.zone, events: i.events }, rows = await rowsOf(p.id), used = rows.map(taskOf).find(t => !t.removed && t.when && "after" in t.when && !next.events.some(e => e.id === (t.when as { after: { event: string } }).after.event)); if (used) refuse(`"${used.text}" still counts from a start you took out. Change that task first.`);
            // Every task that counts from a start gets its new date, and counts as changed. So a calendar notices.
            const moved = rows.filter(r => { const t = taskOf(r), a = dueOf(t, p), b = dueOf(t, next); return JSON.stringify(a) !== JSON.stringify(b) || (p.zone !== next.zone && b?.time !== undefined); });
            for (const r of moved) { const t = taskOf(r), m = t.when && !t.removed ? momentFor(t.when, next.events, next.zone) : null; if (m && "problem" in m) refuse(`"${t.text}": ${m.problem}`); }
            await put(next, moved.map(r => ({ id: r.id, before: r, next: fieldsOf(taskOf(r)) })), me, [{ sql: "UPDATE plan_plans SET name = ?, zone = ?, events = ?, revision = revision + 1 WHERE id = ?", values: [i.name.trim(), i.zone, JSON.stringify(i.events), p.id] }]);
            return { moved: moved.length };
          },
        }),
        // What stood out, for the page that makes a task from it. Whoever may not see the finding gets nothing.
        "plan.finding": action({ who: "Anyone in the project. It shows only a finding they may see", input: group({ "project!": words, "finding!": words }), check: member, async run(me, i) { const slow: string[] = [], finding = await base.ask("findings.one", { me, project: i.project, finding: i.finding }, { ...SLOW, late: part => slow.push(part) }); return { finding, slow }; } }),
        "plan.add": action({ who: "Those who may change this plan", note: "Added tasks to a plan", input: group({ ...planIn, "tasks!": list(free), once: words }), check: (who, i) => planner(who, i.project, i.plan), run: (seen, i) => once(seen.me, "add", i as unknown as Once, PRESS, keep => again(seen, async p => { const made = await fresh(seen, p, i.tasks), result = { tasks: made.map(f => f.id) }; await put(p, made, seen.me, keep(result, inPlanNow(made))); return result; })) }),
        // The rows of a file: new tasks and changes together, in one step.
        "plan.bring": action({
          who: "Those who may change this plan", note: "Brought tasks in from a file", input: group({ ...planIn, "add!": list(free), "change!": list(group({ "id!": words, "base!": free, "mine!": free })), once: words }), check: (who, i) => planner(who, i.project, i.plan),
          run: (seen, i) => once(seen.me, "bring", i as unknown as Once, PRESS, keep => again(seen, async p => {
            const wanted = i.change as { id: string; base: unknown; mine: unknown }[]; if (!i.add.length && !wanted.length) refuse("Tick at least one row first."); if (wanted.length > MOST_TASKS || new Set(wanted.map(c => c.id)).size !== wanted.length) refuse("Two rows change the same task. Keep one of them.");
            const made = i.add.length ? await fresh(seen, p, i.add) : [], clashes: { text: string; clashes: Clash[] }[] = [], changes: Change[] = [];
            for (const c of wanted) { const got = await change(seen, p, c.id, c.base, c.mine); if (!got.same) changes.push(got.change); if (got.clashes.length) clashes.push({ text: got.change.next.text, clashes: got.clashes }); }
            const result = { tasks: made.map(f => f.id), added: made.length, changed: changes.length, clashes }; await put(p, [...made, ...changes], seen.me, keep(result, `From your file, ${made.length} ${made.length === 1 ? "task was" : "tasks were"} added and ${changes.length} ${changes.length === 1 ? "was" : "were"} changed.`)); return result;
          })),
        }),
        "plan.save": action({ who: "Those who may change this plan", note: "Changed a task", input: group({ ...taskIn, "base!": free, "mine!": free }), check: (who, i) => plannerOf(who, i.project, i.task), run: (seen, i) => again(seen, async p => { const got = await change(seen, p, i.task, i.base, i.mine); if (!got.same) await put(p, [got.change], seen.me); return { task: shown((await row(i.project, i.task))!, p.zone), clashes: got.clashes }; }) }),
        "plan.move": action({ who: "Those who may change this plan", input: group({ ...taskIn, after: text }), check: (who, i) => plannerOf(who, i.project, i.task), run: (seen, i) => again(seen, async p => { const rows = (await rowsOf(p.id)).filter(r => !r.removed || r.id === i.task), to = placeAfter(rows.map(taskOf), i.task, i.after || null); await put(p, rows.filter(r => r.id === i.task || (to.fresh && to.fresh[r.id] !== taskOf(r).order)).map(r => ({ id: r.id, before: r, next: { ...fieldsOf(taskOf(r)), order: to.fresh?.[r.id] ?? to.order } })), seen.me); }) }),
        "plan.status": action({
          who: "Those who may change this plan, and the owner of the task", note: "Changed how far a task is", input: group({ ...taskIn, "status!": oneOf(...STATUSES), note: text }),
          async check(who, i) { const me = base.signedIn(who), t = await mine(me, i.project, i.task), full = await quietly(plannerOf(me, i.project, i.task)); if (!t && !full) { await plannerOf(me, i.project, i.task); throw new NotForYou(); } return { me, project: i.project, p: (full?.p ?? (await planRow(t!.plan)))!, full: Boolean(full) }; },
          run: (seen, i) => again(seen, async p => {
            if (!seen.full && i.status === "stopped") refuse("Only those who change the plan can stop a task. Write a note that says why it can't be done."); if (i.note && i.note.length > LONGEST) refuse(`Keep the note under ${LONGEST} letters.`);
            // Whoever does the task answers in their own field. What the planner wrote stays.
            const t = (await row(i.project, i.task))!, now = fieldsOf(taskOf(t)), said = i.note?.trim(), next = { ...now, status: i.status, ...(said ? (t.owner_person === seen.me.id ? { reply: said } : { note: said }) : {}) }; if (whatMoved(now, next).length) await put(p, [{ id: t.id, before: t, next }], seen.me);
          }),
        }),
        "plan.history": action({
          who: "Those who may change this plan", input: group(taskIn), check: (who, i) => plannerOf(who, i.project, i.task),
          async run({ wide }, i) { const rows = await db.all<{ revision: number; at: string; by_person: string | null; moved: string; body: string }>("SELECT revision, at, by_person, moved, body FROM plan_versions WHERE task = ? ORDER BY revision DESC LIMIT 100", [i.task]), names = await named(i.project, rows.map(r => r.by_person), wide); return rows.map(r => { const b = JSON.parse(r.body) as TaskFields; return { revision: r.revision, at: r.at, by: names[r.by_person ?? ""] || null, moved: JSON.parse(r.moved) as string[], text: b.text, status: b.status }; }); },
        }),
        // A draft for a task, from wherever it came. Saying no changes nothing, and is kept in the history.
        "plan.draft": action({
          who: "Those who may change this plan", note: "Answered a draft for a task", input: group({ ...taskIn, "text!": words, basedOn: text, "decision!": oneOf("accept", "reject") }), check: (who, i) => plannerOf(who, i.project, i.task),
          run: (seen, i) => again(seen, async p => { const rows = await rowsOf(p.id), t = rows.find(r => r.id === i.task)!, got = answerDraft(fieldsOf(taskOf(t)), { text: i.text, ...(i.basedOn !== undefined ? { basedOn: i.basedOn } : {}) }, i.decision); if ("problem" in got) return refuse(got.problem); sound(checkTask(got, { ...p, tasks: rows.map(taskOf) }, t.id)); await put(p, [{ id: t.id, before: t, next: got }], seen.me); }),
        }),
        "plan.mine": action({
          who: "Anyone in the project. It lists only their own tasks", input: group({ "project!": words }), check: member,
          async run(me, i) { const fields = settingsOf(await records.template(i.project)).fields, out = []; for (const { r, p } of await owned(me.id, i.project)) out.push({ ...forOwner(taskOf(r), { ...p, tasks: (await rowsOf(p.id)).map(taskOf) } as Plan, fields), state: shown(r, p.zone).state }); return out.sort((a, b) => ((a.due?.day ?? "9999") < (b.due?.day ?? "9999") ? -1 : 1)); },
        }),
        // For the first page of a project: my own tasks that are close, and for those who run plans, how many of the others are late.
        "plan.due": action({
          who: "Anyone in the project. Only their own tasks, and counts of the plans they may open", input: group({ "project!": words }), check: member,
          async run(me, i) { const own = (await owned(me.id, i.project)).map(({ r, p }) => ({ ...shown(r, p.zone), zone: p.zone })).filter(t => ["late", "today", "soon"].includes(t.state)).map(t => ({ id: t.id, text: t.text, due: t.due, zone: t.zone, state: t.state })), late = []; for (const p of await plansFor(me, i.project)) { const n = (await rowsOf(p.id)).filter(r => !r.removed && r.owner_person !== me.id && shown(r, p.zone).state === "late").length; if (n) late.push({ plan: p.id, name: p.name, late: n }); } return { own, late }; },
        }),
      },
      gives: {
        // One task, for a part that puts it somewhere else. Only for its owner and for those who may change the plan.
        "plan.task": async ({ me, project, task }: { me: Account; project: string; task: string }) => { const t = (await mine(me, project, task)) ?? (await quietly(plannerOf(me, project, task)))?.t; return t && !t.removed ? dated(t) : null; },
        // Everything one person still has to do, in the projects they are still in.
        "plan.owned": async ({ person }: { person: string }) => { const out = []; let on = 0, off = 0; for (const { project } of await db.all<{ project: string }>(`SELECT DISTINCT t.project FROM plan_tasks t JOIN members m ON m.project = t.project AND m.account = t.owner_person WHERE t.owner_person = ? AND t.removed = 0 AND ${WITH_RIGHTS}`, [person])) { if (!(await base.on(project))) { off++; continue; } on++; for (const { r } of await owned(person, project)) if (r.due && !["completed", "stopped"].includes(taskOf(r).status)) out.push(await dated(r)); } return off && !on ? null : out; }, // null: this part is off everywhere, so it can't say. That isn't the same as "nothing to do"
        // What following up needs to know. Only for those who may read the plan, and the one who was asked to look at the task.
        "plan.followed": async ({ me, project, task }: { me: Account; project: string; task?: string }) => {
          if (!(await inIt(me, project))) return [];
          const since = await startsOf(project, task), plans = new Map((await plansFor(me, project)).map(p => [p.id, p])), out = [];
          for (const r of await db.all<TaskRow>(`SELECT * FROM plan_tasks WHERE project = ?${task ? " AND id = ?" : ""} ORDER BY rowid`, [project, ...(task ? [task] : [])])) { const p = plans.get(r.plan) ?? (r.reviewer_person === me.id ? await planRow(r.plan) : null); if (!p || !(await isOut(p))) continue; out.push(followed(r, p, since)); }
          return out;
        },
        // The shared plan of one talk, in short. "mark" changes when what was agreed changes, and not when somebody finishes a task.
        "plan.forRound": async ({ me, project, collection }: { me: Account; project: string; collection: string }) => {
          if (!(await quietly(entry(me, project, collection)))) return null; const [r] = await db.all<PlanRow>("SELECT * FROM plan_plans WHERE collection = ? AND project = ?", [collection, project]); if (!r) return { plan: null, tasks: [], mark: "none" };
          const p = planOf(r), tasks = inPlan((await rowsOf(p.id)).map(taskOf)), out = await Promise.all(tasks.map(async t => ({ text: t.text, who: t.owner?.person ? await nameOf(project, t.owner.person, false) : t.owner?.name ?? null, day: dueOf(t, p)?.day ?? null, status: t.status })));
          return { plan: p.id, tasks: byDate(out.map((o, n) => ({ ...o, due: dueOf(tasks[n]!, p) }))).map(({ due: _d, ...o }) => o), mark: await base.fingerprint(JSON.stringify(tasks.map((t, n) => [t.id, t.text, out[n]!.who, dueOf(t, p), t.goal ?? null]))) };
        },
        "review.waiting": async ({ me, project }: { me: Account; project: string }) => {
          if (!(await inIt(me, project))) return [];
          const out: object[] = [], seen = new Set<string>(), say = (r: TaskRow, zone: string, opens: string) => { const s = shown(r, zone).state; if (seen.has(r.id) || !["late", "today", "soon"].includes(s)) return; seen.add(r.id); out.push({ about: `task ${r.id}`, title: taskOf(r).text, reason: s === "late" ? "late" : "due-soon", due: r.due!, opens }); };
          for (const { r, p } of await owned(me.id, project)) say(r, p.zone, "act/my-tasks");
          for (const p of await plansFor(me, project)) for (const r of await rowsOf(p.id)) if (!r.removed) say(r, p.zone, `act/plan/${p.id}`);
          return out;
        },
        // Which round each task rests on, by its plan and by its findings, and the names people typed as owner or as the one who checks. For a check before something of a plan goes out of PACT. It never goes to a page.
        "plan.rests": { evenOff: true, give: async ({ project }: { project: string }) => {
          const plans = new Map((await db.all<{ id: string; collection: string | null }>("SELECT id, collection FROM plan_plans WHERE project = ?", [project])).map(p => [p.id, p.collection])), tasks = (await db.all<TaskRow>("SELECT * FROM plan_tasks WHERE project = ?", [project])).map(r => ({ r, t: taskOf(r) }));
          return { tasks: tasks.map(({ r, t }) => ({ id: r.id, collection: plans.get(r.plan) ?? null, findings: t.findings ?? [] })), names: [...new Set(tasks.flatMap(({ t }) => [t.owner?.name, t.reviewerName]).filter(x => x !== undefined))] };
        } },
        // Which person has which tasks. Only people with an account and rights: a name somebody typed may be anyone, and one person could be typed in three ways.
        // For totals that are protected before anybody sees them. It never goes to a page.
        "plan.work": async ({ project }: { project: string }) => {
          const out: { who: string; task: object }[] = [], since = await startsOf(project);
          for (const r of await db.all<TaskRow>(`SELECT t.* FROM plan_tasks t JOIN members m ON m.project = t.project AND m.account = t.owner_person WHERE t.project = ? AND t.removed = 0 AND ${WITH_RIGHTS} ORDER BY t.rowid`, [project])) { const t = taskOf(r); if (t.status !== "stopped") out.push({ who: r.owner_person!, task: { id: t.id, text: t.text, status: t.status, goal: t.goal, baseline: t.baseline, measure: t.measure, finished: r.finished, ...since.get(t.id) } }); }
          return out;
        },
      },
    };
  },
} satisfies PartServer;

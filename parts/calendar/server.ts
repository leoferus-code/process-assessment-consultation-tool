// Puts a task in somebody's own calendar. PACT sends nothing by itself: the person presses, and their calendar asks once more.
import { Shapes } from "../../engine/src/index.ts";
import { action, hasRights, noNames, NotForYou } from "../../server/src/part.ts";
import type { Account, Base, PartServer } from "../../server/src/part.ts";
import { asAddress, asFeed, asFile, FILE_TYPE, fileName, NEUTRAL, quiet, tells } from "./event.ts";
import type { Dated } from "./event.ts";
import { SERVICES } from "./services.ts";

const { words, group } = Shapes, MINUTES = 10, HOUR = 36e5;
// What another part says about a task with a date.
interface Known { id: string; project: string; text: string; day: string | null; time: string | null; second?: boolean; zone: string; revision: number; changed: string; status: string }
const soundTask = (t: Known | null): t is Known => Boolean(t) && [t!.id, t!.project, t!.text, t!.zone, t!.changed].every(x => typeof x === "string") && Number.isInteger(t!.revision) && (t!.day === null || /^\d{4}-\d\d-\d\d$/.test(t!.day));

const SLOW = { seconds: 10 }; // a large project takes longer than the usual 3 seconds
export default {
  tables: {
    steps: [[
      // Only a fingerprint of the link is kept. "project" stays empty, because one link holds a person's tasks from every project.
      "CREATE TABLE calendar_links (project TEXT NOT NULL, key TEXT PRIMARY KEY, person TEXT NOT NULL, made TEXT NOT NULL, read_at TEXT, closed INTEGER NOT NULL DEFAULT 0) STRICT", "CREATE INDEX calendar_links_person ON calendar_links (person)",
      // Which date somebody put in their calendar, so PACT can say when it has changed.
      "CREATE TABLE calendar_added (project TEXT NOT NULL, task TEXT NOT NULL, person TEXT NOT NULL, day TEXT NOT NULL, time TEXT, at TEXT NOT NULL, PRIMARY KEY (task, person)) STRICT",
    ]],
    own: { calendar_links: { people: ["person"], leaveOut: ["*"] }, calendar_added: { people: ["person"] } },
  },
  open(base: Base) {
    const { db, refuse } = base, inside = async (who: Account | null, project: string) => { const me = base.signedIn(who); if (!hasRights(await base.memberOf(me, project))) throw new NotForYou(); return me; }, taskIn = { "project!": words, "task!": words };
    // Whoever may see the task may put it in their calendar. The part that has the task decides that, every time.
    const taskFor = async (who: Account | null, i: { project: string; task: string }) => { const me = await inside(who, i.project), slow: string[] = [], t = await base.ask<Known>("plan.task", { me, project: i.project, task: i.task }, { late: part => slow.push(part) }); if (slow.length) refuse("The plan took too long to answer. Try again in a moment."); if (!soundTask(t) || t.project !== i.project) throw new NotForYou(); return { me, t }; };
    const event = (t: Known): Dated | null => (t.day ? { id: t.id, text: t.text, day: t.day, ...(t.time ? { time: t.time } : {}), ...(t.second === true ? { second: true as const } : {}), zone: t.zone, revision: t.revision, changed: t.changed, link: `${base.address}/#/p/${t.project}/act/my-tasks`, ...(t.status === "stopped" ? { stopped: true } : {}) } : null);
    const namesIn = async (project: string) => (await db.all<{ name: string }>("SELECT name FROM people WHERE project = ?", [project])).map(p => p.name);
    const safe = (s: string) => s.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "~"), back = (s: string) => s.replaceAll("-", "+").replaceAll("_", "/").replaceAll("~", "=");
    // A phone opens a calendar file best from a real address. This one holds the event itself, sealed, and works for a few minutes.
    const fileLink = async (e: Dated) => `/calendar/one/${safe(await base.seal("one event", JSON.stringify({ e, ends: base.now().getTime() + MINUTES * 60000 })))}/${fileName}`;
    const gone = () => new Response("PACT can't find this, or it doesn't work any more.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } }), file = (text: string) => new Response(text, { headers: { "content-type": FILE_TYPE, "content-disposition": `inline; filename="${fileName}"` } });
    const mineOnly = async (who: Account | null) => base.signedIn(who);

    return {
      gives: noNames("calendar"),
      actions: {
        "calendar.look": action({
          who: "Whoever may see the task", input: group(taskIn), check: taskFor,
          async run({ t }) {
            const e = event(t); if (!e) return { title: t.text, tells: [], neutral: NEUTRAL, day: null, time: null, buttons: [] };
            const said = tells(t.text, await namesIn(t.project)), both = said.length ? [e, { ...e, text: NEUTRAL }] : [e], buttons = [];
            for (const s of SERVICES) if (s.way !== "subscribe") { const [own, neutral] = await Promise.all(both.map(x => (s.way === "address" ? asAddress(x, s) : fileLink(x)))); buttons.push({ id: s.id, own: own!, neutral: neutral ?? own! }); }
            return { title: t.text, tells: said, neutral: NEUTRAL, day: t.day, time: t.time, buttons };
          },
        }),
        // Remembers which date this person took, for one reason: to say when it changes.
        "calendar.took": action({ who: "Whoever may see the task", input: group(taskIn), check: taskFor, async run({ me, t }) { if (t.day) await db.batch([{ sql: "INSERT INTO calendar_added (project, task, person, day, time, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (task, person) DO UPDATE SET day = excluded.day, time = excluded.time, at = excluded.at", values: [t.project, t.id, me.id, t.day, t.time, base.time()] }]); } }),
        "calendar.changed": action({
          who: "Anyone in the project. Only what they put in their own calendar", input: group({ "project!": words }), check: (who, i) => inside(who, i.project),
          async run(me, i) { const out: { task: string; at: string; stopped: boolean; slow?: string }[] = []; let slow = ""; for (const a of await db.all<{ task: string; day: string; time: string | null; at: string }>("SELECT task, day, time, at FROM calendar_added WHERE project = ? AND person = ?", [i.project, me.id])) { const t = slow ? null : await base.ask<Known>("plan.task", { me, project: i.project, task: a.task }, { late: part => { slow = part; } }); if (slow) { out.push({ task: a.task, at: a.at, stopped: false, slow }); continue; } if (!soundTask(t)) continue; const over = t.status === "stopped"; if (over || t.day !== a.day || t.time !== a.time) out.push({ task: a.task, at: a.at, stopped: over }); } return out; },
        }),
        "calendar.state": action({ who: "Anyone signed in, about their own link", copy: true, input: group({}), check: mineOnly, async run(me) { const [l] = await db.all<{ made: string; read_at: string | null }>("SELECT made, read_at FROM calendar_links WHERE person = ? AND closed = 0", [me.id]), host = new URL(base.address).hostname; return { link: l ? { made: l.made, read: l.read_at } : null, home: /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)|\.(local|localhost|lan|internal|test)$/.test(host) || !host.includes(".") }; } }),
        // Shown once. A new link cuts the old one off.
        "calendar.link": action({ who: "Anyone signed in, for their own tasks", copy: true, note: "Made a private calendar link", input: group({}), check: mineOnly, async run(me) { const key = base.newKey(); await db.batch([{ sql: "DELETE FROM calendar_links WHERE person = ?", values: [me.id] }, { sql: "INSERT INTO calendar_links (project, key, person, made) VALUES ('', ?, ?, ?)", values: [await base.fingerprint(key), me.id, base.time()] }]); return { address: `${base.address}/calendar/mine/${key}/tasks.ics` }; } }),
        "calendar.cut": action({ who: "Anyone signed in, their own link", copy: true, note: "Cut off a private calendar link", input: group({}), check: mineOnly, async run(me) { await db.batch([{ sql: "DELETE FROM calendar_links WHERE person = ?", values: [me.id] }]); } }),
      },
      doors: [
        { method: "GET", path: "/calendar/one/*", async open(request) { try { const { e, ends } = JSON.parse(await base.unseal("one event", back(new URL(request.url).pathname.split("/")[3] ?? ""))) as { e: Dated; ends: number }; return ends > base.now().getTime() ? file(asFile(e)) : gone(); } catch { return gone(); } } },
        // The private link. Every time, it looks up again whose it is, and which projects they are still in.
        {
          method: "GET", path: "/calendar/mine/*",
          async open(request) {
            const key = new URL(request.url).pathname.split("/")[3] ?? "", mark = await base.fingerprint(key), [l] = key ? await db.all<{ person: string; read_at: string | null }>("SELECT person, read_at FROM calendar_links WHERE key = ? AND closed = 0", [mark]) : [];
            if (!l) return gone();
            const out: Dated[] = [];
            // An empty calendar would take every task and its reminder away. When nobody can say what the tasks are, a calendar keeps the ones it has.
            let slow = false; const all = await base.askAll<Known[]>("plan.owned", { person: l.person }, { ...SLOW, late: () => { slow = true; } }); const sure = !slow && all.length > 0, tasks = all.flat(), here = new Map<string, boolean>(); for (const t of tasks) if (soundTask(t) && !here.has(t.project)) here.set(t.project, await base.on(t.project)); if (!sure || (tasks.length && ![...here.values()].some(Boolean))) return Response.json({ error: "PACT can't tell right now. Ask again later." }, { status: 503, headers: { "retry-after": "600" } });
            for (const t of tasks) { if (!soundTask(t) || !here.get(t.project)) continue; const e = event(t); if (e) out.push(quiet(e)); }
            if (!l.read_at || base.now().getTime() - Date.parse(l.read_at) > HOUR) await db.batch([{ sql: "UPDATE calendar_links SET read_at = ? WHERE key = ?", values: [base.time(), mark] }]);
            return file(asFeed(out, "PACT"));
          },
        },
      ],
    };
  },
} satisfies PartServer;

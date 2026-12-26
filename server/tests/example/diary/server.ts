import { Shapes } from "../../../../engine/src/index.ts";
import { action, noNames, onlyGrows } from "../../../src/part.ts";
import type { Base, PartServer } from "../../../src/part.ts";

const { words, group } = Shapes;
export default {
  tables: {
    steps: [["CREATE TABLE diary_lines (id TEXT PRIMARY KEY, project TEXT NOT NULL, person TEXT NOT NULL, line TEXT NOT NULL, link TEXT) STRICT", ...onlyGrows("diary_lines", ["id", "project", "line"])], ["CREATE TABLE diary_keys (project TEXT NOT NULL, sealed TEXT) STRICT"]],
    own: { diary_lines: { people: ["person"], leaveOut: ["link"] }, diary_keys: { leaveOut: ["*"] } },
  },
  open({ db, may, keeperOnly, newId, newKey, fingerprint, seal, unseal, on, whoIs, notForYou, address, ask }: Base) {
    return {
      gives: noNames("diary"),
      actions: {
        "diary.write": action({ who: "Those who may write in the diary", note: "Wrote in the diary", input: group({ "project!": words, "line!": words }), check: (me, i) => may(me, i.project, "diary:write"), async run({ me }, i) { const key = newKey(); await db.batch([{ sql: "INSERT INTO diary_lines (id, project, person, line, link) VALUES (?, ?, ?, ?, ?)", values: [newId(), i.project, me.id, i.line, await fingerprint(key)] }]); return { link: `${address}/diary/${key}` }; } }),
        "diary.read": action({ who: "Those who may write in the diary", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "diary:write"), run: async (_, i) => ({ lines: await db.all("SELECT person, line FROM diary_lines WHERE project = ? ORDER BY rowid", [i.project]), answers: await ask("nobody knows this") }) }),
        "diary.mine": action({ who: "Whoever wrote something", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "diary:own"), run: ({ me }, i) => db.all("SELECT line FROM diary_lines WHERE project = ? AND person = ?", [i.project, me.id]) }),
        "diary.keep": action({ copy: true, who: "The person this copy belongs to", input: group({ "secret!": words }), check: me => keeperOnly(me), async run(_, i) { await db.batch([{ sql: "INSERT INTO diary_keys (project, sealed) VALUES ('', ?)", values: [await seal("key", i.secret)] }]); } }),
        "diary.show": action({ copy: true, who: "The person this copy belongs to", input: group({}), check: me => keeperOnly(me), async run() { const [k] = await db.all<{ sealed: string }>("SELECT sealed FROM diary_keys"); const other = await unseal("another purpose", k!.sealed).then(() => "opened", () => "stays shut"); return { sealed: k!.sealed, secret: await unseal("key", k!.sealed), other }; } }),
      },
      doors: [
        { method: "GET", path: "/diary/*", async open(request) { const [l] = await db.all<{ project: string; line: string }>("SELECT project, line FROM diary_lines WHERE link = ?", [await fingerprint(new URL(request.url).pathname.slice("/diary/".length))]); if (!l || !(await on(l.project))) return notForYou(); return new Response(l.line, { headers: { "content-type": "text/plain", "set-cookie": "a=b" } }); } },
        { method: "POST", path: "/diary/who", async open(request) { return Response.json({ who: (await whoIs(request))?.email ?? null, said: await request.text() }); } }],
    };
  },
} satisfies PartServer;

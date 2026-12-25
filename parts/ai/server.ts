// The AI part on the server: the connection of the client's own AI, the questions to it, and the door for AI apps.
// It only explains and suggests. Nothing in here can change a result, a rule or an order, release anything, or send something to a person.
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { groupMinimum, Shapes } from "../../engine/src/index.ts";
import type { Template } from "../../engine/src/index.ts";
import { action, NotForYou } from "../../server/src/part.ts";
import type { Account, AppIn, Apps, Base, Door, Input, PartServer } from "../../server/src/part.ts";
import { cleanAddress } from "./address.ts";
import { APPS, appOf, DESCRIBES, KNOWN, LOCAL } from "./apps.ts";
import { commentFacts, factsOf, fromList, mapFacts, taskFacts } from "./facts.ts";
import type { FindingLike } from "./facts.ts";
import { ask, logLine, models, prepare, preview, SAMPLE, USE_NAMES } from "./gate.ts";
import type { Chosen, Fact, Prepared, Use } from "./gate.ts";
import { cleanKey, purposeOf } from "./key.ts";
import { AiTrouble, REASONS } from "./providers/shape.ts";
import { provider, PROVIDERS } from "./providers/list.ts";
import { clean, INSTRUCTIONS, maybe, TOOLS } from "./read.ts";
import type { Rules } from "./read.ts";

const { words, text, yes, whole, list, group, oneOf } = Shapes;
const AT = "/ai/mcp", DOORS = { authorize: "/ai/authorize", token: "/ai/token", register: "/ai/register", revoke: "/ai/revoke" };
const MOST = 200, EACH = 300, LONG = 85;
interface Copy { provider: string | null; address: string | null; model: string | null; key: string | null; most: number; apps: number; each: number; hosts: string; waiting: string }
const NOTHING: Copy = { provider: null, address: null, model: null, key: null, most: MOST, apps: 0, each: EACH, hosts: "[]", waiting: "[]" };
interface Allowed { use: boolean; apps: boolean; names: boolean; comments: boolean }

export default {
  tables: {
    steps: [[
      // One line for the whole copy. "project" is empty, so none of it is ever in a backup.
      "CREATE TABLE ai_copy (project TEXT NOT NULL PRIMARY KEY, provider TEXT, address TEXT, model TEXT, key TEXT, most INTEGER, apps INTEGER, each INTEGER, hosts TEXT, waiting TEXT)",
      "CREATE TABLE ai_allowed (project TEXT NOT NULL PRIMARY KEY, use INTEGER, apps INTEGER, names INTEGER, comments INTEGER)",
      "CREATE TABLE ai_count (project TEXT NOT NULL, month TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (month, who))",
    ]],
    // A project that is brought back somewhere else starts with everything off. Another copy may use another AI.
    own: { ai_copy: { leaveOut: ["*"] }, ai_allowed: { leaveOut: ["*"] }, ai_count: { leaveOut: ["*"] } },
  },
  open(base: Base) {
    const { db, records, keeperOnly, signedIn, may, refuse, notForYou, hush, address: here } = base;
    const local = base.ownServer, online = () => "address" in cleanAddress(here, false) && !new URL(here).port;
    const copy = async (): Promise<Copy> => ({ ...NOTHING, ...Object.fromEntries(Object.entries((await db.all<Copy>("SELECT * FROM ai_copy WHERE project = ''"))[0] ?? {}).filter(([, v]) => v !== null)) });
    const save = async (what: Partial<Copy>) => { const c = { ...(await copy()), ...what }; await db.batch([{ sql: "INSERT INTO ai_copy (project, provider, address, model, key, most, apps, each, hosts, waiting) VALUES ('', ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (project) DO UPDATE SET provider = excluded.provider, address = excluded.address, model = excluded.model, key = excluded.key, most = excluded.most, apps = excluded.apps, each = excluded.each, hosts = excluded.hosts, waiting = excluded.waiting", values: [c.provider, c.address, c.model, c.key, c.most, c.apps, c.each, c.hosts, c.waiting] }]); };
    const allowed = async (project: string): Promise<Allowed> => { const [a] = await db.all<Record<keyof Allowed, number | null>>("SELECT use, apps, names, comments FROM ai_allowed WHERE project = ?", [project]); return { use: a?.use === 1, apps: a?.apps === 1, names: a?.names === 1, comments: a?.comments === 1 }; };
    const month = () => base.time().slice(0, 7), used = async (who: string) => (await db.all<{ n: number }>("SELECT n FROM ai_count WHERE month = ? AND who = ?", [month(), who]))[0]?.n ?? 0;
    // Counted before anything is sent, and in one step. So many at once can't go past the limit together.
    async function count(who: string, most: number): Promise<boolean> { const [n] = await db.batch([{ sql: "INSERT INTO ai_count (project, month, who, n) SELECT '', ?, ?, 1 WHERE ? > 0 ON CONFLICT (month, who) DO UPDATE SET n = n + 1 WHERE n < ?", values: [month(), who, most, most] }]); return !!n; }
    const peopleOf = async (project: string) => (await db.all<{ name: string | null; email: string | null }>("SELECT name, email FROM people WHERE project = ? UNION SELECT NULL, email FROM members WHERE project = ?", [project, project])).flatMap(p => [p.name, p.email]).filter((x): x is string => !!x);
    const ownWords = (kit: Template) => JSON.stringify([kit.items, kit.sections, kit.scales, kit.organization, kit.rules, kit.terms]);
    const keyOf = async (c: Copy) => (c.key && c.provider ? await base.unseal(purposeOf(c.provider, c.address), c.key).catch(() => null) : null);
    const way = { fetch: (to: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => fetch(to, init), seconds: 75 };
    // An AI that fails is never a fault of PACT. It says why, in plain words.
    const plainly = async <T>(work: Promise<T>): Promise<T> => { try { return await work; } catch (e) { if (e instanceof AiTrouble) return refuse(e.message); throw e; } };
    const chosen = async (c: Copy): Promise<Chosen> => {
      if (!c.provider || !c.model) return refuse("No AI is connected to this PACT.");
      const key = await keyOf(c); if (c.key && !key) refuse("PACT can't open the saved key any more. The person who runs this PACT has to connect the AI again.");
      return { provider: c.provider, key, address: c.address, model: c.model, own: local };
    };
    const given = (i: Input): { provider: string; key: string | null; address: string | null } => {
      const p = provider(i.provider) ?? refuse("PACT doesn't know this AI."), key = i.key ? cleanKey(i.key) ?? refuse("This doesn't look like a key. Copy it again, all of it, without spaces inside.") : null;
      if (!key && p.needs.some(n => n.id === "key" && n.needed)) refuse("Paste the key first.");
      let address: string | null = null;
      if (p.needs.some(n => n.id === "address")) { const a = cleanAddress(i.address ?? "", local); if ("problem" in a) return refuse(a.problem); address = a.address; }
      return { provider: p.id, key, address };
    };

    // ---------- Facts for a question ----------
    interface Asked { use: Use; project: string; collection?: string; finding?: string; columns?: string[] }
    async function gather(me: Account, i: Asked): Promise<{ facts: Fact[]; kit: Template; smallest: number }> {
      const project = i.project, kit = await records.template(project), round = i.collection ? await hush(records.collection(i.collection)) : null;
      if (round && round.project !== project) notForYou();
      const of = async (k: Template) => groupMinimum(round ? await base.strictest(round, k) : k);
      if (i.use === "map") { await may(me, project, "setup"); const columns = [...new Set((i.columns ?? []).map(c => c.trim().slice(0, 300)).filter(Boolean))].slice(0, 200); if (!columns.length) refuse("Paste the questions of the other survey first, one on each line."); return { facts: mapFacts(columns, kit), kit, smallest: await of(kit) }; }
      if (i.use === "themes") { if (!round) return refuse("Choose a round first."); return { facts: commentFacts(await base.act(me, "comments.read", { collection: round.id }), round.released !== null), kit, smallest: await of(round.kit) }; }
      // A finding: from the part for findings, or one that somebody wrote down in a round. Both ask first if this person may see it.
      if (!i.finding) return refuse("Choose a finding first.");
      const short = await base.ask<FindingLike>("findings.one", { me, project, finding: i.finding }), at = short?.collection ?? round?.id;
      let f = short;
      // The short form has no numbers. The list does, and it asks again if this person may see it.
      if (short && at) f = fromList((await maybe(base.act<{ findings: { id: string }[] }>(me, "findings.list", { collection: at })))?.findings?.find(x => x.id === i.finding)) ?? short;
      if (!f && round) f = ((await base.act<{ findings: FindingLike[] }>(me, "coaching.read", { collection: round.id })).findings ?? []).find(x => x.id === i.finding) ?? null;
      if (!f || typeof f !== "object") return notForYou();
      const from = at ? await hush(records.collection(at)) : null, ready = i.use === "step" ? (((kit.modules ?? []).find(m => m.id === "plan")?.settings as { library?: { id: string; text: string }[] } | undefined)?.library ?? []).slice(0, 40) : [];
      return { facts: [...factsOf(f, from?.kit ?? kit, { personal: !!from?.kit.comparison, released: from ? from.released !== null : true }), ...taskFacts(ready)], kit, smallest: await of(kit) };
    }
    async function prepared(me: Account, i: Asked, room: number): Promise<{ p: Prepared; a: Allowed }> {
      const a = await allowed(i.project), { facts, kit, smallest } = await gather(me, i);
      return { p: prepare(i.use, facts, { switches: { names: a.names, comments: a.comments }, people: await peopleOf(i.project), smallest, room, words: ownWords(kit) }), a };
    }
    // Why there is nothing to send, said the same way for everybody.
    const nothing = (use: Use, a: Allowed): never => refuse(use === "themes" && !a.comments ? "The owner of this project hasn't allowed AI to read comments." : a.names ? "There is nothing here that may go to an AI. It isn't released yet, or too few people answered." : "There is nothing here that may go to an AI. It isn't released yet, too few people answered, or it is about one person and names are off.");
    const question = group({ "project!": words, "use!": oneOf(...USE_NAMES), collection: text, finding: text, columns: list(text) });
    const inProject = async (who: Account | null, i: Input) => { const me = signedIn(who), m = await base.memberOf(me, i.project); return { me, m, project: i.project as string }; };

    // ---------- AI apps ----------
    let started: Promise<Apps> | null = null;
    const apps = () => (started ??= base.apps({ at: AT, scope: "pact:read", doors: DOORS, page: `${here}/#/copy/ai-app/ask/`, describedAt: DESCRIBES }).catch(e => { started = null; throw e; }));
    const extra = (c: Copy): string[] => JSON.parse(c.hosts), trusted = (c: Copy, app: AppIn) => app.returnsTo.length > 0 && app.returnsTo.every(h => KNOWN.includes(h) || extra(c).includes(h));
    // Who it really is: the host it sends people back to. The name it gives itself is shown as what it says, never as a fact.
    const describe = (app: AppIn) => { const known = appOf(app.returnsTo); return { app: app.app, name: known && !app.returnsTo.some(h => LOCAL.includes(h)) ? known.name : null, says: app.name, hosts: app.returnsTo, here: app.returnsTo.every(h => LOCAL.includes(h)), proven: app.proven }; };
    const closed = () => Response.json({ error: "PACT doesn't have this page." }, { status: 404 });
    const door = (method: Door["method"], path: string, open: (r: Request, c: Copy) => Promise<Response>): Door => ({ method, path, async open(r) { const c = await copy(); return c.apps === 1 ? open(r, c) : closed(); } });
    const RATE = "You have reached the number of requests this PACT allows for one person this month. The person who runs this PACT can raise it.";

    function toolsFor(me: Account, app: string, c: Copy) {
      const server = new McpServer({ name: "pact", title: "PACT", version: "1.0.0" }, { instructions: INSTRUCTIONS });
      const said = (what: unknown, wrong = false) => ({ content: [{ type: "text" as const, text: typeof what === "string" ? what : JSON.stringify(what) }], ...(wrong ? { isError: true } : {}) });
      const open = async (project: string) => (await base.on(project)) && (await allowed(project)).apps;
      for (const t of TOOLS) {
        const inputSchema = z.object({ ...(t.needs === "nothing" ? {} : { project: z.string().describe("The id of the project, from list_projects") }), ...(t.needs === "round" ? { round: z.string().describe("The id of the round, from look_at_project") } : {}) } as Record<string, z.ZodString>);
        server.registerTool(t.name, { title: t.title, description: t.about, inputSchema, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }, async i => {
          try {
            if (!(await count(me.id, c.each))) return said(RATE, true);
            if (t.needs === "nothing") {
              const out = []; for (const p of (await base.act<{ projects: { id: string; name: string; example: number }[] }>(me, "me", {})).projects) if (await maybe(open(p.id))) out.push({ project: p.id, name: p.name, madeUp: p.example === 1 });
              await base.note(me, null, "An AI app read: project names", app); return said(out.length ? { projects: out } : "No project here is open to AI apps. The owner of a project can allow it in PACT, under Setup, on the page AI helper.");
            }
            // One answer for "it isn't there", "it isn't yours" and "it isn't open to AI apps".
            const project = String(i.project), shut = "PACT can't find this, or you may not open it with an AI app. Use list_projects to see what is open.";
            if (!(await maybe(base.memberOf(me, project))) || !(await maybe(open(project)))) return said(shut, true);
            const a = await allowed(project), rules: Rules = { names: a.names, comments: a.comments, people: await peopleOf(project), words: ownWords(await records.template(project)) }, read = await base.act<{ kit: Template }>(me, "project.read", { project });
            const r = t.needs === "round" ? await maybe(records.collection(String(i.round))) : null; if (t.needs === "round" && r?.project !== project) return said(shut, true);
            const result = await t.run({ act: (name, more = {}) => base.act(me, name, { ...(t.needs === "round" ? { collection: r!.id } : { project }), ...more }), rules, kit: r ? r.kit : read.kit, round: r ? { id: r.id, label: r.label, released: r.released, personal: !!r.kit.comparison } : null });
            await base.note(me, project, `An AI app read: ${t.kinds}`, app);
            return said(clean(result, rules));
          } catch (e) {
            if (e instanceof NotForYou) return said("PACT can't find this, or this person may not see it.", true);
            if (e instanceof Error && ["Refused", "NeedsTwoSteps", "Changed", "NotConnected"].includes(e.name)) return said(e.message, true);
            throw e;
          }
        });
      }
      return server;
    }
    const doors: Door[] = [
      door("GET", "/.well-known/oauth-authorization-server", async r => (await apps()).handle("about", r)),
      door("GET", "/.well-known/oauth-protected-resource", async r => (await apps()).handle("address", r)),
      door("GET", `/.well-known/oauth-protected-resource${AT}`, async r => (await apps()).handle("address", r)),
      door("POST", DOORS.register, async r => (await apps()).handle("register", r)),
      door("POST", DOORS.token, async r => (await apps()).handle("token", r)),
      door("POST", DOORS.revoke, async r => (await apps()).handle("revoke", r)),
      // Nobody gets anything here. A signed-in person goes on to the page with the question, and anybody else signs in first.
      door("GET", DOORS.authorize, async r => ((await base.whoIs(r)) ? (await apps()).handle("authorize", r) : new Response(null, { status: 302, headers: { location: `${here}/#/copy/ai-app/start/${encodeURIComponent(new URL(r.url).search.slice(1))}` } }))),
      door("POST", "/ai/answer", async (r, c) => {
        // Only PACT's own page may give the answer, and a yes needs a fresh code from the person's phone.
        if (r.headers.get("origin") !== here || !r.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "PACT only takes this from its own page." }, { status: 403 });
        const me = await base.whoIs(r), i = (await r.json().catch(() => null)) as { question?: unknown; yes?: unknown; code?: unknown } | null, no = (error: string, status = 422) => Response.json({ error }, { status });
        if (!me) return no("Please sign in first.", 401);
        if (!me.twoStep) return Response.json({ error: "Turn on two-step sign-in for your account first.", twoStep: true }, { status: 403 });
        if (typeof i?.question !== "string") return no("PACT couldn't read this request.", 400);
        const a = await apps(), app = await a.look(new URLSearchParams(i.question).get("client_id") ?? ""), sure = i.yes === true;
        if (!app || (sure && !trusted(c, app))) return no("PACT doesn't know this app. The person who runs this PACT can allow it first.");
        const done = await a.answer(r, { question: i.question, yes: sure, code: String(i.code ?? "") });
        if ("problem" in done) return no(done.problem === "code" ? "This code isn't right. Use the newest one from your phone." : done.problem === "too many" ? "Too many tries. Wait a minute, then try again." : "This question is too old. Go back to the AI app and connect again.");
        if (sure) await base.note(me, null, "Let an AI app in", app.returnsTo.join(" "));
        return Response.json(done);
      }),
      door("POST", AT, async (r, c) => (await apps()).enter(r, async ({ account, app }) => {
        const a = await (await apps()).look(app); if (!a || !trusted(c, a)) return Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "This app isn't allowed here any more." }, id: null }, { status: 403 });
        // The whole answer is read before it leaves, so the work stays inside the time limit and the safety net of a door.
        const reply = await createMcpHandler(() => toolsFor(account, a.returnsTo.join(" "), c), { maxSubscriptions: 0, keepAliveMs: 0, maxRequestBodySize: 200_000, onerror: e => console.error('Part "ai", an AI app:', e.message) }).fetch(r), said = await reply.text();
        return new Response(said || null, { status: reply.status, headers: reply.headers });
      })),
    ];

    const forgetAsk = { provider: null, address: null, model: null, key: null };
    return {
      actions: {
        // ---------- The whole copy ----------
        "ai.copy": action({
          who: "The person this copy belongs to", copy: true, input: group({}), check: who => keeperOnly(who),
          async run() {
            const c = await copy(), waiting = (JSON.parse(c.waiting) as string[]).filter(h => !extra(c).includes(h));
            return { ownServer: local, providers: PROVIDERS.map(({ id, way, name, about, cost, needs, steps, example }) => ({ id, way, name, about, cost, needs, steps, example: example ?? null })), guides: APPS.map(({ hosts: _h, describes: _d, ...a }) => a),
              now: c.provider ? { provider: c.provider, name: provider(c.provider)?.name ?? c.provider, model: c.model, address: c.address, most: c.most, used: await used("ask") } : null, most: c.most,
              apps: { on: c.apps === 1, each: c.each, address: `${here}${AT}`, online: online(), allowed: extra(c), waiting, in: c.apps === 1 ? (await (await apps()).list()).map(x => ({ ...describe(x), account: x.account, person: x.person, since: x.since })) : [] } };
          },
        }),
        "ai.models": action({ who: "The person this copy belongs to", copy: true, limit: LONG, input: group({ "provider!": words, key: text, address: text }), check: who => keeperOnly(who), run: async (_, i) => ({ models: await plainly(models({ ...given(i), own: local }, way)) }) }),
        "ai.connect": action({
          who: "The person this copy belongs to", copy: true, note: "Connected an AI", limit: LONG, input: group({ "provider!": words, key: text, address: text, "model!": words, "most!": whole }), check: who => keeperOnly(who),
          async run(_, i) {
            const { key, ...g } = given(i), model = i.model.trim().slice(0, 200); if (!model) refuse("Choose a model first."); if (i.most < 1 || i.most > 100_000) refuse("Choose a number from 1 to 100,000.");
            await save({ ...g, model, most: i.most, key: key ? await base.seal(purposeOf(g.provider, g.address), key) : null });
          },
        }),
        "ai.limits": action({ who: "The person this copy belongs to", copy: true, note: "Changed how much AI may be used", input: group({ most: whole, each: whole }), check: who => keeperOnly(who), async run(_, i) { for (const n of [i.most, i.each]) if (n !== undefined && (n < 1 || n > 100_000)) refuse("Choose a number from 1 to 100,000."); await save({ ...(i.most ? { most: i.most } : {}), ...(i.each ? { each: i.each } : {}) }); } }),
        // A test with made-up answers. It says the company's own words too, because nothing real was sent.
        "ai.try": action({
          who: "The person this copy belongs to", copy: true, note: "Tried the AI with made-up answers", limit: LONG, input: group({}), check: who => keeperOnly(who),
          async run() {
            const c = await copy(), to = await chosen(c), p = prepare("explain", SAMPLE, { switches: { names: false, comments: false }, people: [], smallest: 2, room: provider(c.provider!)?.room ?? 9000 });
            if (!(await count("ask", c.most))) refuse("The number of requests for this month is used up. Raise it first.");
            try { return { works: true, answer: await ask(p, to, way) }; } catch (e) { if (e instanceof AiTrouble) return { works: false, reason: e.reason, ...REASONS[e.reason], said: e.said }; throw e; }
          },
        }),
        "ai.example": action({ who: "The person this copy belongs to", copy: true, input: group({}), check: who => keeperOnly(who), run: async () => preview(prepare("explain", SAMPLE, { switches: { names: false, comments: false }, people: [], smallest: 2, room: 9000 })) }),
        "ai.disconnect": action({
          who: "The person this copy belongs to", copy: true, note: "Disconnected the AI", input: group({ "what!": oneOf("ask", "apps", "all") }), check: who => keeperOnly(who),
          async run(_, { what }) {
            const c = await copy(); // the doors close first, then every app is cut off one by one
            await save({ ...(what === "apps" ? {} : forgetAsk), ...(what === "ask" ? {} : { apps: 0, hosts: "[]", waiting: "[]" }) });
            if (what !== "ask" && c.apps === 1) { const a = await apps(); for (const x of new Set((await a.list()).map(x => x.app))) await a.cutOff(x); }
          },
        }),
        "ai.appsOn": action({ who: "The person this copy belongs to", copy: true, note: "Let AI apps connect", input: group({ "understood!": yes }), check: who => keeperOnly(who), async run(_, i) { if (!i.understood) refuse("Say first that you have read what this means."); await apps(); await save({ apps: 1 }); } }),
        "ai.appsHost": action({
          who: "The person this copy belongs to", copy: true, note: "Changed which AI apps may connect", input: group({ "host!": words, "on!": yes }), check: who => keeperOnly(who),
          async run(_, i) { const c = await copy(), host = i.host.trim().toLowerCase(); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) refuse("This isn't the name of a site, such as app.example.com."); await save({ hosts: JSON.stringify(i.on ? [...new Set([...extra(c), host])].slice(0, 20) : extra(c).filter(h => h !== host)), waiting: JSON.stringify((JSON.parse(c.waiting) as string[]).filter(h => h !== host)) }); },
        }),
        "ai.appsCut": action({ who: "The person this copy belongs to", copy: true, note: "Cut off an AI app", input: group({ "app!": words, account: text }), check: who => keeperOnly(who), async run(_, i) { await (await apps()).cutOff(i.app, i.account); } }),

        // ---------- One person ----------
        // What the page with the question needs. An app that isn't known is written down for the owner of the copy, by its host only.
        "ai.appAsks": action({
          who: "Anyone signed in", copy: true, input: group({ "question!": words }), check: async who => signedIn(who),
          async run(me, i) {
            const c = await copy(); if (c.apps !== 1) notForYou();
            const app = await (await apps()).look(new URLSearchParams(i.question).get("client_id") ?? ""); if (!app) return refuse("PACT can't find this app. Go back to it and connect again.");
            const ok = trusted(c, app); if (!ok) { const known = JSON.parse(c.waiting) as string[], more = app.returnsTo.filter(h => !KNOWN.includes(h) && !extra(c).includes(h) && !known.includes(h) && /^[a-z0-9.-]+$/.test(h)); if (more.length && known.length < 10) await save({ waiting: JSON.stringify([...known, ...more].slice(0, 10)) }); }
            return { ...describe(app), ok, twoStep: me.twoStep };
          },
        }),
        "ai.mine": action({ who: "Anyone signed in, about themself", copy: true, input: group({}), check: async who => signedIn(who), run: async me => ({ apps: (await copy()).apps === 1 ? (await (await apps()).list(me.id)).map(x => ({ ...describe(x), since: x.since })) : [] }) }),
        "ai.mineCut": action({ who: "Anyone signed in, about themself", copy: true, note: "Took back the yes for an AI app", input: group({ "app!": words }), check: async who => signedIn(who), async run(me, i) { if ((await copy()).apps === 1) await (await apps()).cutOff(i.app, me.id); } }),

        // ---------- One project ----------
        "ai.project": action({ who: "Anyone in the project", input: group({ "project!": words }), check: inProject, async run({ project }) { const c = await copy(); return { ...(await allowed(project)), connected: c.provider ? { name: provider(c.provider)?.name ?? c.provider, pretend: provider(c.provider)?.way === "pretend" } : null, appsOn: c.apps === 1 }; } }),
        "ai.allow": action({
          who: "A project owner", note: "Changed what AI may see in this project", input: group({ "project!": words, "use!": yes, "apps!": yes, "names!": yes, "comments!": yes }),
          async check(who, i) { const ready = await may(who, i.project, "setup"); if (!ready.m.owner) notForYou(); return ready; },
          async run(_, i) { await db.batch([{ sql: "INSERT INTO ai_allowed (project, use, apps, names, comments) VALUES (?, ?, ?, ?, ?) ON CONFLICT (project) DO UPDATE SET use = excluded.use, apps = excluded.apps, names = excluded.names, comments = excluded.comments", values: [i.project, ...[i.use, i.apps, i.names, i.comments].map(x => (x ? 1 : 0))] }]); },
        }),
        "ai.look": action({
          who: "Anyone who may see what the question is about", input: question, check: inProject,
          async run({ me }, i) { const c = await copy(), { p } = await prepared(me, i as unknown as Asked, provider(c.provider ?? "")?.room ?? 9000); return { ...preview(p), to: provider(c.provider ?? "")?.name ?? null }; },
        }),
        "ai.ask": action({
          who: "Anyone who may see what the question is about, once the project's owner allows AI", limit: LONG, input: question, check: inProject,
          async run({ me, project }, i) {
            const c = await copy(), { p, a } = await prepared(me, i as unknown as Asked, provider(c.provider ?? "")?.room ?? 9000);
            if (!a.use && i.use !== "map") refuse("The owner of this project hasn't switched AI on."); if (!a.use) refuse("Switch AI on for this project first, under Setup, on the page AI helper.");
            const to = await chosen(c); if (p.empty) nothing(p.use, a);
            if (!(await count("ask", c.most))) refuse("The number of AI requests for this month is used up. Everything else keeps working. The person who runs this PACT can raise it.");
            const line = logLine(p, to); await base.note(me, project, `Asked AI (${line.provider}, ${line.model}): ${line.use}`, line.kinds.join(" "));
            return { ...(await plainly(ask(p, to, way))), leftOut: p.leftOut, by: { name: provider(c.provider!)!.name, model: c.model, pretend: provider(c.provider!)!.way === "pretend" } };
          },
        }),
      },
      doors,
    };
  },
} satisfies PartServer;


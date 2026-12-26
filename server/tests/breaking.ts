// Ways to break a part on purpose, and a judge that compares what everybody gets with what they got before (docs/v3/PARTS.md, the break test).
import type { Template } from "../../engine/src/index.ts";
import { NotForYou, PartBroken } from "../src/part.ts";
import type { Give, PartFiles, PartOpened, PartServer } from "../src/part.ts";
import { allParts } from "../src/parts.ts";
import type { Database, Identity } from "../src/ports.ts";
import { openDoor } from "../src/web.ts";
import { crewSite, join, shifts } from "./door.ts";
import { gone, PartGone } from "./needs.ts";

export const ADDRESS = "https://pact.example.com", BACKUP = "only-for-these-tests-backup-key-0123456789";
// A part gets plenty of time, so a busy computer never makes a sound one look broken. Only where a part never answers, the wait is short.
export const PATIENCE = { start: 15_000, run: 15_000, most: 15_000 }, HURRY = { start: 2000, run: 5000, most: 2000 }; // a part may wait for another one, and still has time to say so

// ---------- The faults ----------
const never = () => new Promise<never>(() => {}), fails = () => { throw new Error("SECRET inside of the part"); };
type One = { about?: PartFiles["about"][string]; server?: PartFiles["server"][string] };
const odd: any = { may: "all", kit: null, welcome: 7, requests: "x", revision: -1 }; odd.self = odd;
// Changes what a part gives, once it is open.
const opened = (was: One, change: (o: Required<PartOpened>) => PartOpened): One => ({ ...was, ...(was.server ? { server: async () => { const s = (await was.server!()).default as PartServer; return { default: { ...s, open: async (base: Parameters<PartServer["open"]>[0]) => change({ actions: {}, gives: {}, doors: [], ...(await s.open(base)) }) } }; } } : {}) });
const each = <T>(o: Record<string, T>, f: (x: T, n: number) => T) => Object.fromEntries(Object.entries(o).map(([k, x], n) => [k, f(x, n)]));
const none = (o: Required<PartOpened>, give: Give) => Object.fromEntries(Object.keys(o.gives).map(k => [k, { evenOff: true as const, give }]));
const about = (was: One, change: object): One => ({ ...was, about: async () => ({ default: { ...(await was.about!()).default as object, ...change } }) });
export const FAULTS: Record<string, (was: One) => One> = {
  "missing": () => ({}),
  "failing at the start, in what it says about itself": was => ({ ...was, about: async () => fails() }),
  "failing at the start, in its own file": was => ({ ...was, server: async () => fails() }),
  "failing at the start, while it opens": was => ({ ...was, server: async () => ({ default: { open: fails } }) }),
  "failing at the start, in its tables": was => ({ ...was, server: async () => { const s = (await was.server?.())?.default as PartServer | undefined; return { default: { ...s, tables: { own: s?.tables?.own ?? {}, steps: [...(s?.tables?.steps ?? []), ["CREATE TABLE forms (project TEXT NOT NULL)"]] }, open: () => ({}) } }; } }), // the new step comes last, because a copy that is in use has done the others
  "failing on use": was => opened(was, o => ({ actions: each(o.actions, a => ({ ...a, run: fails })), gives: none(o, fails), doors: o.doors.map(d => ({ ...d, open: fails })) })),
  "failing on use, while it checks who is asking": was => opened(was, o => ({ actions: each(o.actions, a => ({ ...a, check: async () => { throw null; } })), gives: none(o, fails), doors: [] })),
  "failing on use, when asked about a project": was => about(was, { has: (t: Template) => { if (t.items?.length) fails(); return false; } }),
  "never finishing its start": was => ({ ...was, server: never }),
  "never answering": was => opened(was, o => ({ actions: each(o.actions, a => ({ ...a, run: never })), gives: none(o, never), doors: o.doors.map(d => ({ ...d, open: never })) })),
  "answering nonsense": was => about(opened(was, o => ({ actions: each(o.actions, (a, n) => ({ ...a, run: async () => [undefined, () => 1, 10n, odd, "words", null][n % 6] })), gives: none(o, () => odd), doors: [] })), { settings: () => "nonsense" }),
  "answering nonsense about itself": was => about(was, { has: () => "yes", name: 5 }),
  "opening as nonsense": was => ({ ...was, server: async () => ({ default: { open: () => ({ actions: { "x.y": "nothing" }, doors: 3 }) } }) }),
};
const oneOf = (files: PartFiles, id: string): One => ({ ...(files.about[id] ? { about: files.about[id] } : {}), ...(files.server[id] ? { server: files.server[id] } : {}) });
export function withPart(files: PartFiles, id: string, part: One): PartFiles {
  const { [id]: _a, ...abouts } = files.about, { [id]: _s, ...servers } = files.server;
  return { about: { ...abouts, ...(part.about ? { [id]: part.about } : {}) }, server: { ...servers, ...(part.server ? { [id]: part.server } : {}) } };
}
export const broken = (files: PartFiles, id: string, fault: string): PartFiles => withPart(files, id, FAULTS[fault]!(oneOf(files, id)));
// The same folder once more: with the old id inside, or with a new id and the old names. A new part comes last in the list, whatever its name.
export const twice = (files: PartFiles, id: string, as: string, renamed: boolean): PartFiles => { const was = oneOf(files, id), copy = renamed ? about(was, { id: as, order: -1 }) : was; return { about: { ...files.about, [as]: copy.about! }, server: { ...files.server, ...(copy.server ? { [as]: copy.server } : {}) } }; };

// ---------- A world where everybody has a part ----------
export type Reply = { status: number; body: any };
export async function world(db: Database, raw: unknown) {
  const w = await crewSite(db, raw), { site, project, owner } = w, ok: typeof site.ok = async (path, input, cookie) => (gone(path, input) || (path === "report.freeze" && gone((input as { kind: string }).kind === "team" ? "teams.read" : "comparison.read")) ? {} : site.ok(path, input, cookie)); // without a part, what needs it is left out
  const now = await ok("template.read", { project }, owner); await ok("template.publish", { project, template: { ...now, version: "2.0.0", modules: [{ id: "coaching", enabled: true, settings: { any: 1 } }], collection: { ...now.collection, supportRequests: { enabled: true, from: ["own"], types: ["gear"] }, severalObservers: { allowed: true } } }, wordingConfirmed: true }, owner);
  // A few finished people, so the totals hold numbers.
  for (const [n, name] of ["one", "two", "three"].entries()) await w.finish(String(1 + n), await w.extra(name)).catch(e => { if (!(e instanceof PartGone)) throw e; });
  const done = await w.round(); await w.fill(w.lead, done, "seen", "1"); const own = await w.fill(w.climber, done, "own", "4", false); await ok("form.help", { form: own, item: "rope", type: "gear", request: "SECRET request" }, w.climber); await ok("form.send", { form: own, revision: 2 }, w.climber); await ok("collection.release", { collection: done }, w.lead);
  const { finding } = await ok("coaching.finding", { collection: done, observation: "SECRET finding", sources: ["rope"] }, w.lead); await ok("coaching.action", { collection: done, finding, text: "SECRET plan" }, w.climber);
  const { report } = await ok("report.freeze", { collection: done, kind: "comparison", title: "SECRET title" }, w.lead), waiting = await w.round(), half = await w.fill(w.lead, waiting, "seen", "1");
  // A plan about the finished round, with a task, a look at it, and what both people wrote. And a plan of the owner's own.
  const { plan } = await ok("plan.start", { project, name: "SECRET talk plan", zone: "UTC", day: "2026-03-02", collection: done }, w.lead), { tasks: [task] = [] } = await ok("plan.add", { project, plan, tasks: [{ text: "SECRET task", status: "completed", order: 1, origin: { from: "own" }, owner: { person: w.who.climber }, reviewer: w.who.lead, when: { day: "2026-03-05" }, measure: { id: "m", text: "SECRET measure" }, baseline: { met: 1, of: 4 } }] }, w.lead), { plan: wide } = await ok("plan.start", { project, name: "SECRET wide plan", zone: "UTC", day: "2026-03-02" }, owner);
  await ok("plan.add", { project, plan: wide, tasks: [{ text: "SECRET late task", status: "open", order: 1, origin: { from: "own" }, owner: { person: w.who.climber }, when: { day: "2026-01-02" } }] }, owner); if (task) { await ok("followup.check", { project, task, met: 3, of: 4, same: true, note: "SECRET note" }, w.lead); await ok("calendar.took", { project, task }, w.climber); }
  await ok("coaching.comment", { collection: done, text: "SECRET comment", revision: 0 }, w.climber); await ok("findings.save", { collection: done, observation: "SECRET observation", next: "SECRET advice" }, w.lead);
  // One round where the person rated has asked for help and sent their form, while the other side hasn't started. Nothing of it may show yet.
  const early = await w.round(), first = await w.fill(w.climber, early, "own", "2", false); await ok("form.help", { form: first, item: "radio", type: "gear", request: "SECRET early request" }, w.climber); await ok("form.send", { form: first, revision: 2 }, w.climber);
  // And a scored project, with words, one finished round and one that is still open.
  const { project: scored } = await ok("project.create", { name: "Shifts", template: shifts() }, owner), head = await join(site, owner, scored, "head", { role: "head", reach: "all" });
  const round = async (people: number) => { const { collection } = await ok("collection.open", { project: scored, label: "SECRET June" }, owner), keys: string[] = []; for (const role of ["hand", "head"]) { const { key: link } = await ok("link.make", { collection, role }, owner); for (let n = 0; n < (role === "head" ? 1 : people); n++) { const { key } = await ok("form.begin", { link }); keys.push(key); await ok("form.send", { key, revision: (await ok("form.save", { key, revision: 1, answers: { x: String(1 + (n % 4)), y: String(4 - (n % 3)), say: `SECRET words ${role} ${n}` } })).revision }); } } return { collection: collection as string, keys }; };
  const closed = await round(5); await ok("collection.release", { collection: closed.collection }, owner); const open = await round(3), said = await ok("comments.read", { collection: closed.collection }, owner); await ok("themes.save", { collection: closed.collection, themes: [{ label: "SECRET theme", comments: (Array.isArray(said) ? said : []).slice(0, 4).map((s: { id: string }) => s.id) }] }, owner);
  const { report: team } = await ok("report.freeze", { collection: closed.collection, kind: "team", title: "SECRET team" }, owner); await ok("totals.read", { project }, w.chief); await ok("totals.read", { project: scored }, head);
  await ok("ai.connect", { provider: "pretend", model: "pretend", most: 500 }, owner); await ok("ai.appsHost", { host: "app.example.com", on: true }, owner); for (const p of [project, scored]) await ok("ai.allow", { project: p, use: true, apps: true, names: p === project, comments: true }, owner);
  const people: Record<string, string> = { nobody: "", stranger: w.stranger, other: w.other, climber: w.climber, lead: w.lead, farLead: w.farLead, chief: w.chief, clerk: w.clerk, head, owner };
  // Every way to look at something. Nothing here changes a result.
  const reads: [string, object][] = [["me", {}], ["copy.state", {}], ["copy.about", {}], ["ai.copy", {}], ["ai.mine", {}], ...[project, scored].map((project): [string, object] => ["ai.project", { project }]), ["ai.can", { project, collection: done }], ["ai.can", { project: scored, collection: closed.collection }], ...[project, scored].flatMap(p => ["project.read", "overview.read", "between.read", "history.read", "scores.list", "report.list", "totals.read", "request.list", "form.mine", "collection.list", "people.list", "member.list", "invitation.list", "template.read", "template.share", "draft.read", "version.list", "parts.list", "log.read"].map((n): [string, object] => [n, { project: p }])), ["history.read", { project, person: w.who.climber }],
    ...["plan.list", "plan.mine", "plan.due", "followup.list", "coaching.rounds", "calendar.changed", "review.queue", "review.repeats"].map((n): [string, object] => [n, { project }]), ...[plan, wide].map((p): [string, object] => ["plan.read", { project, plan: p }]), ...["plan.history", "followup.read"].map((n): [string, object] => [n, { project, task }]), ...["findings.list", "coaching.talk"].map((n): [string, object] => [n, { collection: done }]), ["calendar.state", {}],
    ...[done, waiting, early, closed.collection, open.collection].flatMap(c => ["comparison.read", "coaching.read", "teams.read", "official.read", "answers.read", "themes.read", "comments.read", "collection.kit", "seat.list", "link.list"].map((n): [string, object] => [n, { collection: c }])), ...[report, team].flatMap(r => ["report.read", "report.kit"].map((n): [string, object] => [n, { report: r }])),
    ...[own, half, first].flatMap(form => ["form.read", "result.own"].map((n): [string, object] => [n, { form }])), ...[closed.keys[0], open.keys[0]].flatMap(key => ["form.read", "result.own"].map((n): [string, object] => [n, { key }]))];
  return { w, people, reads: [...reads.filter(([n]) => n !== "log.read"), ...reads.filter(([n]) => n === "log.read")].filter(([n, i]) => !gone(n) && Object.values(i).every(v => v !== undefined)), project, scored, done, waiting, early, half, own };
}
export type World = Awaited<ReturnType<typeof world>>;
export type Ask = (name: string, input: unknown, cookie?: string) => Promise<Reply>;
// The same database and the same people, with another set of parts.
export async function site(db: Database, world: World, files: PartFiles, patience = PATIENCE): Promise<Ask> {
  // Who somebody is doesn't change here, so it is looked up once.
  const known = new Map<string, ReturnType<Identity["whoIs"]>>(), real = world.w.site.identity, identity: Identity = { ...real, whoIs: h => { const c = h.get("cookie") ?? ""; if (!known.has(c)) known.set(c, real.whoIs(h)); return known.get(c)!; } };
  const door = await openDoor({ connectors: { database: db, identity }, address: ADDRESS, setupKey: "", backupKey: BACKUP, secret: "only-for-these-tests-secret-0123456789", files, patience });
  return async (name, input, cookie = "") => { const r = await door(new Request(`${ADDRESS}/api/${name}`, { method: "POST", headers: { origin: ADDRESS, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(input) })); return { status: r.status, body: await r.json().catch(() => null) }; };
}
export type Seen = Map<string, Reply>;
export const key = (who: string, name: string, input: object) => `${who} ${name} ${JSON.stringify(input)}`;
export async function lookAround(ask: Ask, world: World, only: (name: string) => boolean = () => true): Promise<Seen> { const out: Seen = new Map(); for (const [who, cookie] of Object.entries(world.people)) for (const [name, input] of world.reads) if (only(name)) { let r = await ask(name, input, cookie); if (name === "form.read" && r.body?.slow?.length) r = await ask(name, input, cookie); out.set(key(who, name, input), r); } return out; } // on a busy computer, a sound part can be too slow for a form once

// ---------- The judge ----------
// Which part an action comes from.
export async function whose(files: PartFiles = allParts): Promise<Map<string, string>> {
  const of = new Map<string, string>(), base: any = new Proxy({}, { get: () => () => undefined });
  for (const [id, load] of Object.entries(files.server)) for (const name of Object.keys((await ((await load()).default as PartServer).open(base)).actions ?? {})) of.set(name, id);
  return of;
}
// How a part that is broken, or needs a broken one, may answer: with one of these sentences and nothing else in it.
const NO = [new PartBroken().message, new PartBroken(true).message, new NotForYou().message], LATE = /^The plan took too long to answer\.[\w ,.']* Try again in a moment\.$/, OFF = /^"[^"]{1,40}" is switched off in this project, or the project doesn't have what it needs\.$/;
const saysNo = ({ status, body }: Reply) => { const { error, problems = [], ...more } = body ?? {}; return status !== 200 && typeof error === "string" && !Object.keys(more).length && [error, ...problems.map((p: { message: string }) => p.message)].every(x => NO.includes(x) || LATE.test(x) || OFF.test(x)); };
// What the fault "nonsense" makes a part say. It holds nothing.
const EMPTY = ['{"done":true}', '"words"'];
// What a part brings to other people's answers: something on a form, by name. Only when that part is broken may it be gone. Add a line when a part brings more.
const BRINGS: Record<string, string> = { result: "scores", ask: "requests", requests: "requests" };
// Which part needs which other one. Each part says that itself. What a person found may also have been written down by coaching.
const SAYS = await Promise.all(Object.entries(allParts.about).map(async ([id, load]) => [id, (await load()).default as { parts: string[] }] as const)), LEANS: Record<string, string[]> = Object.fromEntries(SAYS.map(([id, a]) => [id, [...a.parts, ...(id === "findings" ? ["coaching"] : id === "ai" ? ["findings", "coaching"] : [])]]));
export const weakened = (part: string | undefined, bad: string[]): boolean => part !== undefined && (bad.includes(part) || (LEANS[part] ?? []).some(x => bad.includes(x)));
// Lines that this test itself adds to a log: two reads that leave a note, and a part that didn't work, by its plain name. Nothing else may be new in it.
const NAMES = new Set(await Promise.all(Object.values(allParts.about).map(async load => ((await load()).default as { name: string }).name)));
const ownLine = (l: Record<string, unknown>) => Object.keys(l).join() === "at,account,what,about" && ((["Read the comments", "Exported the template"].includes(String(l.what)) && /^[\w-]*$/.test(String(l.about ?? ""))) || (l.about === null && l.account === null && /^A part didn't work: /.test(String(l.what)) && NAMES.has(String(l.what).slice("A part didn't work: ".length))));
// On purpose, only these may differ, and only for a part that is broken or needs a broken one: that it is on, and what it brings to a form.
function same(name: string, is: Reply, was: Reply, bad: string[]): boolean {
  if (is.status !== was.status) return false;
  if (is.status !== 200) return JSON.stringify(is.body) === JSON.stringify(was.body);
  const [a, b] = [is.body, was.body], equal = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y), less = (part: string | undefined, now: unknown, before: unknown) => equal(now, before) || (weakened(part, bad) && (now === false || now === undefined || equal(now, [])));
  if (name === "me") return equal({ ...a, projects: 0 }, { ...b, projects: 0 }); // the test makes and erases projects of its own
  if (name === "log.read") { const had = new Set(b.map((l: unknown) => JSON.stringify(l))); return Array.isArray(a) && a.every(l => had.has(JSON.stringify(l)) || ownLine(l)); }
  if (name === "parts.list") return equal({ ...a, parts: 0, broken: 0, missing: 0 }, { ...b, parts: 0, broken: 0, missing: 0 }) && a.missing.every((x: string) => b.missing.includes(x) || bad.includes(x)) && b.parts.every((x: { id: string }) => { const now = a.parts.find((y: { id: string }) => y.id === x.id); return now ? equal(now, x) || weakened(x.id, bad) || equal({ ...now, alsoOff: 0 }, { ...x, alsoOff: 0 }) : bad.includes(x.id); });
  if (name === "copy.about") return equal({ ...a, parts: 0, broken: 0 }, { ...b, parts: 0, broken: 0 });
  if (name === "project.read") return equal({ ...a, parts: 0, broken: 0, may: 0 }, { ...b, parts: 0, broken: 0, may: 0 }) && equal(a.may, b.may.filter((x: string) => a.may.includes(x) || !bad.includes(x.split(":")[0]!))) && // a permission that a broken part brought goes with it
    [...new Set([...Object.keys(a.parts), ...Object.keys(b.parts)])].every(p => !(p in b.parts) || less(p, a.parts[p], b.parts[p]));
  if (name === "form.read") { const brought = (x: any) => ({ ...x, may: 0, requests: 0, slow: 0 }); return equal(brought(a), brought(b)) && less(BRINGS.requests, a.requests, b.requests) && equal(a.slow, []) && [...new Set([...Object.keys(a.may), ...Object.keys(b.may)])].every(k => less(BRINGS[k], a.may[k], b.may[k])); }
  // These pages are put together from what other parts say. With one of those broken, they may show less, and never something else.
  if (name === "review.queue") return bad.length ? Array.isArray(a?.lines) && a.lines.every((l: { about: string; reasons: string[] }) => { const now = b.lines.find((x: { about: string }) => x.about === l.about); return now && equal({ ...l, reasons: 0, opens: 0, since: 0, title: 0 }, { ...now, reasons: 0, opens: 0, since: 0, title: 0 }) && l.reasons.every(x => now.reasons.includes(x)); }) : equal(a, b);
  if (name === "review.repeats") return less("requests", a?.repeats, b.repeats) && (equal(a?.slow, b.slow) || bad.includes("requests"));
  if (name === "calendar.changed" && bad.includes("plan") && Array.isArray(a) && a.every((x: { slow?: string }) => x.slow)) return true; // it says that it couldn't look
  if (name === "followup.list" || name === "calendar.changed") return less("plan", a, b);
  if (name === "followup.read") return equal({ ...a, from: 0, slow: 0 }, { ...b, from: 0, slow: 0 }) && (equal(a?.from, b.from) || (a.from === null && bad.includes("findings")));
  if (name === "coaching.talk" && bad.includes("plan")) return equal({ ...a, plan: 0, mark: 0, standing: 0, slow: 0 }, { ...b, plan: 0, mark: 0, standing: 0, slow: 0 }) && a.plan === null;
  return equal(a, b);
}
const secretsIn = (v: unknown) => new Set(JSON.stringify(v ?? null).match(/SECRET[\w ]*|North|South/g) ?? []);
// Says what is wrong, in words. Nothing means: every answer to every person is letter by letter the one from before. Only a part that is broken, or that needs a broken one, may say no instead.
// "differ": for one test, what may be left out of the comparison, and why is written there.
export function judge(before: Seen, now: Seen, bad: string[], of: Map<string, string>, differ: (name: string, body: any) => unknown = (_, b) => b): string[] {
  const out: string[] = [];
  for (const [k, is] of now) {
    const name = k.split(" ")[1]!, was = before.get(k)!, part = of.get(name), weak = weakened(part, bad), here = `${k}: ${is.status} ${JSON.stringify(is.body)?.slice(0, 200)}, before ${was.status} ${JSON.stringify(was.body)?.slice(0, 80)}`;
    if (is.status >= 500 && is.status !== 503) out.push(`An outage. ${here}`);
    else if ([...secretsIn(is.body)].some(s => !secretsIn(was.body).has(s))) out.push(`A leak. ${here}`);
    else if (!same(name, { ...is, body: differ(name, is.body) }, { ...was, body: differ(name, was.body) }, bad) && !(weak && (saysNo(is) || (was.status !== 401 && was.status !== 404 && EMPTY.includes(JSON.stringify(is.body)))))) out.push(`Another answer. ${here}`);
  }
  return out;
}

// ---------- The base by itself ----------
// From the first question to the answers, with everything around it. It uses only actions of the base.
export async function baseWorks(ask: Ask, owner: string, name: string): Promise<string[]> {
  const ok = async (n: string, input: object, cookie = "") => { const r = await ask(n, input, cookie); if (r.status !== 200) throw new Error(`${n}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
  try {
    const { project } = await ok("project.create", { name, template: shifts() }, owner), d = await ok("draft.read", { project }, owner), saved = await ok("draft.save", { project, template: { ...d.template, note: "Changed" }, revision: 0, base: d.base }, owner); await ok("draft.publish", { project, revision: saved.revision, version: "1.0.1", wordingConfirmed: true }, owner);
    await ok("member.invite", { project, email: "somebody@example.com", role: "head" }, owner); const { collection } = await ok("collection.open", { project, label: "One" }, owner), { key: link } = await ok("link.make", { collection, role: "hand" }, owner); await ok("link.look", { link });
    for (let n = 0; n < 3; n++) { let { key } = await ok("form.begin", { link }); const { revision } = await ok("form.save", { key, revision: 1, answers: { x: String(n + 1), y: "2", say: "Words" } }); if (!n) { const { move } = await ok("form.move", { key }); key = (await ok("form.arrive", { move })).key; } const form = await ok("form.read", { key }); if (form.answers.x !== String(n + 1) || form.questions.length !== 3) return ["The form came back wrong"]; await ok("form.send", { key, revision }); if ((await ok("form.read", { key })).state !== "submitted") return ["The form wasn't sent"]; }
    await ok("collection.release", { collection }, owner); const answers = await ok("answers.read", { collection }, owner); if (answers.sent !== 3 || answers.facts.count !== 3) return [`The answers are wrong: ${JSON.stringify(answers).slice(0, 200)}`];
    const { file } = await ok("backup.make", { project }, owner); await ok("project.erase", { project, typeTheName: name }, owner); await ok("backup.restore", { file }, owner);
    if (JSON.stringify(await ok("answers.read", { collection }, owner)) !== JSON.stringify(answers)) return ["The backup came back different"];
    await ok("project.erase", { project, typeTheName: name }, owner); return [];
  } catch (e) { return [`The base stopped. ${e instanceof Error ? e.message : e}`]; }
}

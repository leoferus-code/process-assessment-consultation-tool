// Ways to break a part on purpose, and a judge that compares what everybody gets with what they got before (docs/v3/PARTS.md, the break test).
import type { Template } from "../../engine/src/index.ts";
import { NotForYou, PartBroken } from "../src/part.ts";
import type { Give, PartFiles, PartOpened, PartServer } from "../src/part.ts";
import type { Database, Identity } from "../src/ports.ts";
import { openDoor, webTools } from "../src/web.ts";
import { openPact } from "../src/actions.ts";
import { crew, crewSite, join, shifts } from "./door.ts";
import { looksOf } from "./looks.ts";
import type { DoorLook, Filled, Look, Looks } from "./looks.ts";
import { withDiary } from "./parts.ts";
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
// It keeps its place in the list, because the order counts.
export function withPart(files: PartFiles, id: string, part: One): PartFiles {
  const put = <T,>(list: Record<string, T>, one: T | undefined): Record<string, T> => { const out = { ...list }; if (one) out[id] = one; else delete out[id]; return out; };
  return { about: put(files.about, part.about), server: put(files.server, part.server) };
}
export const broken = (files: PartFiles, id: string, fault: string): PartFiles => withPart(files, id, FAULTS[fault]!(oneOf(files, id)));
// The same folder once more: with the old id inside, or with a new id and the old names. A new part comes last in the list, whatever its name.
export const twice = (files: PartFiles, id: string, as: string, renamed: boolean): PartFiles => { const was = oneOf(files, id), copy = renamed ? about(was, { id: as, order: -1 }) : was; return { about: { ...files.about, [as]: copy.about! }, server: { ...files.server, ...(copy.server ? { [as]: copy.server } : {}) } }; };

// ---------- A world where everybody has a part ----------
// Every part of PACT, and the example part, which has a door, tables and permissions of its own.
export const everyPart: PartFiles = withDiary;
export type Reply = { status: number; body: any; headers?: Record<string, string> }; // headers: of a door only
// What may differ from one time to the next in the headers of the same answer. Everything else in them is compared.
const HEADERS_THAT_CHANGE = ["date"];
export async function world(db: Database, raw: unknown) {
  const looks = await looksOf(everyPart), dress = (t: Template) => Object.values(looks).reduce((x, l) => l.kit?.(x) ?? x, t);
  const w = await crewSite(db, raw, { files: everyPart }), { site, project, owner } = w, ok: typeof site.ok = async (path, input, cookie) => (gone(path, input) ? {} : site.ok(path, input, cookie)); // without a part, what needs it is left out
  const now = await ok("template.read", { project }, owner); await ok("template.publish", { project, template: dress({ ...now, version: "2.0.0", modules: [{ id: "coaching", enabled: true, settings: { any: 1 } }], collection: { ...now.collection, supportRequests: { enabled: true, from: ["own"], types: ["gear"] }, severalObservers: { allowed: true } } }), wordingConfirmed: true }, owner);
  // A few finished people, so the totals hold numbers.
  for (const [n, name] of ["one", "two", "three"].entries()) await w.finish(String(1 + n), await w.extra(name)).catch(e => { if (!(e instanceof PartGone)) throw e; });
  const done = await w.round(); await w.fill(w.lead, done, "seen", "1"); const own = await w.fill(w.climber, done, "own", "4", false); await ok("form.help", { form: own, item: "rope", type: "gear", request: "SECRET request" }, w.climber); await ok("form.send", { form: own, revision: 2 }, w.climber); await ok("collection.release", { collection: done }, w.lead);
  const waiting = await w.round(), half = await w.fill(w.lead, waiting, "seen", "1");
  // One round where the person rated has asked for help and sent their form, while the other side hasn't started. Nothing of it may show yet.
  const early = await w.round(), first = await w.fill(w.climber, early, "own", "2", false); await ok("form.help", { form: first, item: "radio", type: "gear", request: "SECRET early request" }, w.climber); await ok("form.send", { form: first, revision: 2 }, w.climber);
  // And a scored project, with words, one finished round and one that is still open.
  const { project: scored } = await ok("project.create", { name: "Shifts", template: dress(shifts()) }, owner), head = await join(site, owner, scored, "head", { role: "head", reach: "all" });
  const round = async (people: number) => { const { collection } = await ok("collection.open", { project: scored, label: "SECRET June" }, owner), keys: string[] = []; for (const role of ["hand", "head"]) { const { key: link } = await ok("link.make", { collection, role }, owner); for (let n = 0; n < (role === "head" ? 1 : people); n++) { const { key } = await ok("form.begin", { link }); keys.push(key); await ok("form.send", { key, revision: (await ok("form.save", { key, revision: 1, answers: { x: String(1 + (n % 4)), y: String(4 - (n % 3)), say: `SECRET words ${role} ${n}` } })).revision }); } } return { collection: collection as string, keys }; };
  const closed = await round(5); await ok("collection.release", { collection: closed.collection }, owner); const open = await round(3);
  const people: Record<string, string> = { nobody: "", stranger: w.stranger, other: w.other, climber: w.climber, lead: w.lead, farLead: w.farLead, chief: w.chief, clerk: w.clerk, head, owner };
  const filled: Filled = { ok, door: r => site.door(r), address: ADDRESS, people, who: w.who, project, done, waiting, early, own, half, first, scored, closed: closed.collection, open: open.collection, keys: [closed.keys[0]!, open.keys[0]!], made: {} };
  // Each part fills in its own, with its own actions, and says how to look at it.
  const has: Record<string, Looks> = {}; for (const [id, l] of Object.entries(looks)) try { filled.made[id] = await l.fill?.(filled); has[id] = l; } catch (e) { if (!(e instanceof PartGone)) throw e; }
  const { key: invitation } = await ok("member.invite", { project, email: "waiting@example.com", role: "climber" }, owner), { key: link } = await ok("link.make", { collection: open.collection, role: "hand" }, owner), { key: pass } = await ok("pass.make", { collection: waiting, perspective: "seen", name: "Another lead" }, owner);
  // Every way to look at the base. Nothing here changes a result.
  const both = (n: string): Look[] => [project, scored].map(p => [n, { project: p }]), base: Look[] = [["me", {}], ["copy.state", {}], ["copy.about", {}], ["copy.template", { name: "Crew" }], ["template.check", { file: JSON.stringify(shifts()) }], ["invitation.look", { key: invitation }], ["link.look", { link }], ["pass.look", { key: pass }], ["addon.look", { project: scored, addOn: { id: "x" } }],
    ...["project.read", "form.mine", "collection.list", "people.list", "member.list", "invitation.list", "template.read", "template.share", "draft.read", "version.list", "parts.list"].flatMap(both), ["version.read", { project, version: "1.0.0" }], ...[done, waiting, early, closed.collection, open.collection].flatMap(c => ["answers.read", "collection.kit", "seat.list", "link.list"].map((n): Look => [n, { collection: c }])), ...[own, half, first].map((form): Look => ["form.read", { form }]), ...filled.keys.map((key): Look => ["form.read", { key }])];
  return { w, people, looks: has, reads: [...base, ...Object.values(has).flatMap(l => l.reads?.(filled) ?? []), ...both("log.read")], doors: Object.entries(has).flatMap(([part, l]) => (l.doors?.(filled) ?? []).map(d => ({ part, ...d }))).map((d, n) => ({ ...d, n })), at: Date.now(), project, scored, done, waiting, early, half, own };
}
// What the base's own actions without a log line do, when they aren't looked at above.
const BASE_CHANGES: Record<string, string> = { "copy.claim": "Makes the first account", "backup.look": "Only says what is in the file the person brings", "invitation.accept": "Makes an account", "draft.save": "Saves a draft", "draft.rebase": "Moves a draft on", "pass.start": "Starts a form", "pass.ask": "Asks for a new link", "form.move": "Takes a form along", "form.arrive": "Takes a form along", "form.begin": "Starts a form", "seat.begin": "Starts a form", "form.save": "Saves a form", "form.send": "Sends a form" };
export type World = Awaited<ReturnType<typeof world>>;
export type Ask = ((name: string, input: unknown, cookie?: string) => Promise<Reply>) & { door(d: DoorLook, cookie?: string): Promise<Reply> };
// The same database and the same people, with another set of parts.
export async function site(db: Database, world: World, files: PartFiles, patience = PATIENCE): Promise<Ask> {
  // Who somebody is doesn't change here, so it is looked up once.
  const known = new Map<string, ReturnType<Identity["whoIs"]>>(), real = world.w.site.identity, identity: Identity = { ...real, whoIs: h => { const c = h.get("cookie") ?? ""; if (!known.has(c)) known.set(c, real.whoIs(h)); return known.get(c)!; } };
  // The clock stands still, so "due today" is the same in every answer.
  const door = await openDoor({ connectors: { database: db, identity }, address: ADDRESS, setupKey: "", backupKey: BACKUP, secret: "only-for-these-tests-secret-0123456789", library: [{ name: "Crew", template: crew() }], files, patience, tools: { ...webTools, now: () => new Date(world.at) } });
  return Object.assign(async (name: string, input: unknown, cookie = "") => { const r = await door(new Request(`${ADDRESS}/api/${name}`, { method: "POST", headers: { origin: ADDRESS, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(input) })); return { status: r.status, body: await r.json().catch(() => null) }; }, { door: async ({ method = "GET", path, headers = {}, body }: DoorLook, cookie = "") => { const r = await door(new Request(`${ADDRESS}${path}`, { method, headers: { ...headers, ...(cookie ? { cookie } : {}) }, ...(body === undefined ? {} : { body }) })), text = await r.text(); let read: unknown = text; try { read = JSON.parse(text); } catch { /* words */ } return { status: r.status, body: r.status === 200 ? { text } : read, headers: Object.fromEntries([...r.headers].filter(([k]) => !HEADERS_THAT_CHANGE.includes(k))) }; } });
}
export type Seen = Map<string, Reply>;
export const key = (who: string, name: string, input: object) => `${who} ${name} ${JSON.stringify(input)}`;
export async function lookAround(ask: Ask, world: World, only: (name: string) => boolean = () => true): Promise<Seen> {
  const out: Seen = new Map();
  for (const [who, cookie] of Object.entries(world.people)) {
    for (const d of world.doors) if (only(doorName(d))) out.set(key(who, doorName(d), {}), await ask.door(d, cookie));
    // On a busy computer, a sound part can be too slow for a form once.
    for (const [name, input] of world.reads) if (only(name)) { let r = await ask(name, input, cookie); if (name === "form.read" && r.body?.slow?.length) r = await ask(name, input, cookie); out.set(key(who, name, input), r); }
  }
  return out;
}
// With its place in the list, because one door can be tried with several keys.
const doorName = (d: DoorLook & { part: string; n: number }) => `door:${d.part}:${d.method ?? "GET"}:${d.path}#${d.n}`;

// ---------- The judge ----------
// What is known about the parts: which one an action or a door belongs to, what each brings to a form, and which parts it needs.
export interface Book { of(name: string): string | undefined; all: string[]; brings: Record<string, string>; leans: Record<string, string[]>; less: Record<string, string[]>; differ: NonNullable<Looks["differ"]>; blur: NonNullable<Looks["blur"]>; no: RegExp[]; logs: RegExp[] }
export async function bookOf(db: Database, world: World): Promise<Book> {
  const { whose, parts } = await openPact({ ...webTools, connectors: { database: db }, setupKey: "", files: everyPart, patience: PATIENCE, address: ADDRESS });
  return { of: name => (name.startsWith("door:") ? name.split(":")[1] : whose.get(name)), all: [...whose.values()], brings: Object.fromEntries(Object.entries(world.looks).flatMap(([id, l]) => (l.brings ?? []).map(b => [b, id]))), leans: Object.fromEntries(Object.entries(parts).map(([id, a]) => [id, [...a.parts, ...(world.looks[id]?.leans ?? [])]])), less: Object.assign({}, ...Object.values(world.looks).map(l => l.less ?? {})), differ: Object.assign({}, ...Object.values(world.looks).map(l => l.differ ?? {})), blur: Object.assign({}, ...Object.values(world.looks).map(l => l.blur ?? {})), no: Object.values(world.looks).flatMap(l => l.no ?? []), logs: Object.values(world.looks).flatMap(l => l.logs ?? []) };
}
// Everything that can be looked at must be looked at, by somebody who gets to see something. Says what is forgotten.
export async function forgotten(db: Database, world: World, seen: Seen, files: PartFiles = everyPart): Promise<string[]> {
  const pact = await openPact({ ...webTools, connectors: { database: db }, setupKey: "", files, patience: PATIENCE, address: ADDRESS }), out: string[] = [], good = new Set([...seen].filter(([, r]) => r.status === 200 && facts(r.body).size > 0).map(([k]) => k.split(" ")[1]!)), looked = new Set(world.reads.map(([n]) => n));
  const idle = (part: string | undefined) => part !== undefined && (pact.parts[part]?.parts ?? []).some(p => !Object.hasOwn(pact.parts, p)); // taken out: a part it needs. Then it rightly shows nothing
  for (const [name, a] of Object.entries(pact.actions)) { const part = pact.whose.get(name), changes = part ? world.looks[part]?.changes ?? {} : BASE_CHANGES; if (looked.has(name) ? !good.has(name) && !idle(part) : !a.note && !Object.hasOwn(changes, name)) out.push(looked.has(name) ? `${name}: everybody who looks sees nothing` : `${name}: nobody looks at it. Add it to "reads" in ${part ? `parts/${part}/tests/looks.ts` : "server/tests/breaking.ts"}, or to "changes" with what it changes`); }
  const opens = (d: { part: string; method: string; path: string }, l: DoorLook & { part: string }) => l.part === d.part && (l.method ?? "GET") === d.method && (d.path.endsWith("*") ? l.path.startsWith(d.path.slice(0, -1)) : l.path.split("?")[0] === d.path);
  for (const d of pact.doors) if (!Object.hasOwn(world.looks[d.part]?.changes ?? {}, `${d.method} ${d.path}`) && !world.doors.some(l => opens(d, l) && good.has(doorName(l)))) out.push(`The door ${d.method} ${d.path}: nobody looks at it, or everybody sees nothing. Add it to "doors" in parts/${d.part}/tests/looks.ts`);
  // What isn't there any more: an old excuse, or a look at nothing.
  for (const [part, l] of Object.entries(world.looks)) for (const name of Object.keys(l.changes ?? {})) if (pact.whose.get(name) !== part && !pact.doors.some(d => d.part === part && `${d.method} ${d.path}` === name)) out.push(`${name}: "changes" in parts/${part}/tests/looks.ts names it, but this part has no such action or door`);
  for (const name of [...looked, ...Object.keys(BASE_CHANGES)]) if (!Object.hasOwn(pact.actions, name)) out.push(`${name}: the test names it, but there is no such action`);
  for (const l of world.doors) if (!pact.doors.some(d => opens(d, l))) out.push(`${doorName(l)}: the test opens it, but there is no such door`);
  return out;
}
const facts = (v: unknown, name = "", out = new Set<string>()): Set<string> => { if (Array.isArray(v)) v.forEach(x => facts(x, name, out)); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) facts(x, k, out); else if (v !== null && v !== undefined) out.add(`${name}: ${JSON.stringify(v)}`); return out; };
// How a part that is broken, or needs a broken one, may answer: with one of these sentences and nothing else in it.
const NO = [new PartBroken().message, new PartBroken(true).message, new NotForYou().message, "PACT doesn't have this page."], OFF = /^"[^"]{1,40}" is switched off in this project, or the project doesn't have what it needs\.$/;
const saysNo = ({ status, body }: Reply, no: RegExp[]) => { const { error, problems = [], ...more } = body ?? {}; return status !== 200 && typeof error === "string" && !Object.keys(more).length && [error, ...problems.map((p: { message: string }) => p.message)].every(x => NO.includes(x) || OFF.test(x) || no.some(n => n.test(x))); };
// What the fault "nonsense" makes a part say. It holds nothing.
const EMPTY = ['{"done":true}', '"words"', 'null'];
export const weakened = (part: string | undefined, bad: string[], { leans }: Book): boolean => part !== undefined && (bad.includes(part) || (leans[part] ?? []).some(x => bad.includes(x)));
// Lines that this test itself adds to a log: two reads that leave a note, and a part that didn't work, by its plain name. Nothing else may be new in it.
const NAMES = new Set(await Promise.all(Object.values(everyPart.about).map(async load => ((await load()).default as { name: string }).name)));
const ownLine = (l: Record<string, unknown>, logs: RegExp[]) => Object.keys(l).join() === "at,account,what,about" && (((["Read the comments", "Exported the template"].includes(String(l.what)) || logs.some(r => r.test(String(l.what)))) && /^[\w-]*$/.test(String(l.about ?? ""))) || (l.about === null && l.account === null && /^A part didn't work: /.test(String(l.what)) && NAMES.has(String(l.what).slice("A part didn't work: ".length))));
// On purpose, only these may differ, and only for a part that is broken or needs a broken one: that it is on, and what it brings to a form.
function same(name: string, is: Reply, was: Reply, bad: string[], book: Book): boolean {
  if (is.status !== was.status || JSON.stringify(is.headers) !== JSON.stringify(was.headers)) return false;
  if (is.status !== 200) return JSON.stringify(is.body) === JSON.stringify(was.body);
  const blur = Object.hasOwn(book.blur, name) ? book.blur[name]! : (x: any) => x, [a, b] = [blur(is.body), blur(was.body)], equal = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y), less = (part: string | undefined, now: unknown, before: unknown) => equal(now, before) || (weakened(part, bad, book) && (now === false || now === undefined || equal(now, [])));
  if (name === "me") return equal({ ...a, projects: 0 }, { ...b, projects: 0 }); // the test makes and erases projects of its own
  if (name === "log.read") { const had = new Set(b.map((l: unknown) => JSON.stringify(l))); return Array.isArray(a) && a.every(l => had.has(JSON.stringify(l)) || ownLine(l, book.logs)); }
  if (name === "parts.list") return equal({ ...a, parts: 0, broken: 0, missing: 0 }, { ...b, parts: 0, broken: 0, missing: 0 }) && a.missing.every((x: string) => b.missing.includes(x) || bad.includes(x)) && b.parts.every((x: { id: string }) => { const now = a.parts.find((y: { id: string }) => y.id === x.id); return now ? equal(now, x) || weakened(x.id, bad, book) || equal({ ...now, alsoOff: 0 }, { ...x, alsoOff: 0 }) : bad.includes(x.id); });
  if (name === "copy.about") return equal({ ...a, parts: 0, broken: 0 }, { ...b, parts: 0, broken: 0 });
  if (name === "project.read") return equal({ ...a, parts: 0, broken: 0, may: 0 }, { ...b, parts: 0, broken: 0, may: 0 }) && equal(a.may, b.may.filter((x: string) => a.may.includes(x) || !weakened(x.split(":")[0]!, bad, book))) && // a permission that a broken part brought goes with it
    [...new Set([...Object.keys(a.parts), ...Object.keys(b.parts)])].every(p => !(p in b.parts) || less(p, a.parts[p], b.parts[p]));
  if (name === "form.read") { const brought = (x: any) => ({ ...x, may: 0, requests: 0, slow: 0 }); return equal(brought(a), brought(b)) && less(book.brings.requests, a.requests, b.requests) && equal(a.slow, []) && [...new Set([...Object.keys(a.may), ...Object.keys(b.may)])].every(k => less(book.brings[k], a.may[k], b.may[k])); }
  // A part can say itself how its answer changes while another one is broken.
  if (Object.hasOwn(book.differ, name)) return equal(a, b) || (bad.length > 0 && book.differ[name]!(a, b, x => weakened(x, bad, book)));
  // Some answers hold what other parts gave. While one of those is broken, something may be missing. Nothing may be new.
  return equal(a, b) || ((book.less[name] ?? []).some(p => weakened(p, bad, book)) && [...facts(a)].every((had => (f: string) => had.has(f))(facts(b))));
}
const secretsIn = (v: unknown) => new Set(JSON.stringify(v ?? null).match(/SECRET[\w ]*|North|South/g) ?? []);
// Says what is wrong, in words. Nothing means: every answer to every person is letter by letter the one from before. Only a part that is broken, or that needs a broken one, may say no instead.
// "differ": for one test, what may be left out of the comparison, and why is written there.
export function judge(before: Seen, now: Seen, bad: string[], book: Book, differ: (name: string, body: any) => unknown = (_, b) => b): string[] {
  const out: string[] = [];
  for (const [k, is] of now) {
    const name = k.split(" ")[1]!, was = before.get(k)!, part = book.of(name), weak = weakened(part, bad, book), here = `${k}: ${is.status} ${JSON.stringify(is.body)?.slice(0, 200)}, before ${was.status} ${JSON.stringify(was.body)?.slice(0, 80)}`;
    if (is.status >= 500 && is.status !== 503) out.push(`An outage. ${here}`);
    else if ([...secretsIn([is.body, is.headers])].some(s => !secretsIn([was.body, was.headers]).has(s))) out.push(`A leak. ${here}`);
    else if (!same(name, { ...is, body: differ(name, is.body) }, { ...was, body: differ(name, was.body) }, bad, book) && !(weak && (saysNo(is, book.no) || (was.status !== 401 && was.status !== 404 && EMPTY.includes(JSON.stringify(is.body)))))) out.push(`Another answer. ${here}`);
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

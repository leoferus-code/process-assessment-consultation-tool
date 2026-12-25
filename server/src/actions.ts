// Everything a person can ask PACT to do. Each action says who may do it, and nothing runs before that is checked.
// An action without a check can't be written: the check gives the action what it works with.
import { aboutOf, answeredHow, answerFacts, betweenObservers, changeBetween, checkTemplate, compare, compareSeveral, decodeResult, findCodes, groupMinimum, NEVER, partList, partOn, partsMissing, PERMISSION, readTemplate, shareTemplate, whatChanged, withAddOn, withoutAddOn, mayDo, mayFollow, officialOf, possibleResults, PERMISSIONS, questionsFor, scaleOf, scoreOne, seenIn, simulate, SITUATIONS, Shapes, checkShape, teamFacts, totalsBy, urgentTier } from "../../engine/src/index.ts";
import type { Item, AddOn, Answers, CodeFormat, Given, Kept, Parts, Possible, Sample, Situation, Template } from "../../engine/src/index.ts";
import type { BrokenPart } from "../../engine/src/load.ts";
import { countsOf, eraseProject, makeBackup, openBackup, partsWithoutPlace, restore } from "./backup.ts";
import { NeedsTwoSteps, NotForYou, NotSignedIn, PartBroken } from "./part.ts";
import type { Action, Base, Input, Member, PartFiles, Round, Seat } from "./part.ts";
import { allParts, askParts, guarded, limitOf, openParts, partTables, PATIENCE } from "./parts.ts";
import type { OpenPart, Patience } from "./parts.ts";
import { NotConnected } from "./ports.ts";
import type { Account, AppsHow, Connectors, Statement } from "./ports.ts";
import { Changed, ENGINE_VERSION, openRecords, Refused } from "./records.ts";
import type { Tools } from "./records.ts";

export { NeedsTwoSteps, NotForYou, NotSignedIn, PartBroken };

// The templates this copy came with, and their made-up answers.
export interface LibraryEntry { name: string; template: Template; demo?: Sample }
export interface Settings extends Tools { connectors: Connectors; newKey(): string; fingerprint(key: string): Promise<string>; setupKey: string; backupKey?: string; library?: LibraryEntry[]; modified?: boolean; address?: string; secret?: string; ownServer?: boolean; files?: PartFiles; patience?: Patience } // files: the parts of this copy. Without it, every part in parts/.
interface MemberRow { owner: number; role: string | null; allowed: string; reach: string }
type Old<Ready = any> = Action<Ready> & { part?: string };

// What an owner can do beyond the template's list. Their own answers belong to a role, so those aren't here.
const OWNER_CAN = new Set(Object.keys(PERMISSIONS).filter(p => p !== "fill-form" && !p.startsWith("own-")));
// Anything about other people needs two steps.
const NEEDS_TWO = new Set(["comparisons", "coaching", "history", "team-reports", "setup"]);
const { text, words, file, whole, yes, free, oneOf, list, group, either } = Shapes;
const reach = either(oneOf("all"), list(group({ "by!": words, "name!": words })));
const MOST_DRAFT = 900_000, INVITE_DAYS = 7, MOVE_MINUTES = 10, SEES_ROUNDS = ["setup", "comparisons", "coaching", "history", "team-reports", "totals"], DEFAULT_STATUSES = ["received", "in progress", "completed", "declined"];

export async function openPact(settings: Settings) {
  // The parts this copy has. They start at the end, once everything they may use is ready.
  let parts: Parts = {}, open: OpenPart[] = [], broken: BrokenPart[] = [];
  const { connectors, now, newId, newKey, fingerprint } = settings, db = connectors.database, records = openRecords(db, { now, newId, parts: () => parts }), patience = settings.patience ?? PATIENCE;
  const refuse = (message: string): never => { throw new Refused([{ at: "", message }]); }, on = (kit: Template, id: string) => partOn(kit, id, parts);
  const time = () => now().toISOString();
  const signedIn = (me: Account | null): Account => { if (!me) throw new NotSignedIn(); return me; };
  // Records say plainly what is missing. From outside, that must look the same as "not for you".
  const hush = async <T>(work: Promise<T>): Promise<T> => { try { return await work; } catch (e) { if (e instanceof Refused) throw new NotForYou(); throw e; } };

  // ---------- The checks ----------
  const memberOf = async (me: Account, project: string): Promise<Member> => {
    const [m] = await db.all<MemberRow>("SELECT owner, role, allowed, reach FROM members WHERE project = ? AND account = ?", [project, me.id]);
    if (!m) throw new NotForYou();
    return { owner: m.owner === 1, role: m.role, allowed: JSON.parse(m.allowed), reach: JSON.parse(m.reach) };
  };
  // A permission that a part brings exists only while that part is on.
  const ofPart = (permission: string) => { const id = permission.split(":")[0]!, all = permission.includes(":") ? aboutOf(parts, id)?.permissions : undefined; return all && Object.hasOwn(all, permission) ? { id, own: all[permission]!.own === true } : null; };
  const can = (m: Member, kit: Template, permission: string) => { const p = ofPart(permission); if (permission.includes(":") && !(p && on(kit, p.id))) return false; return (m.owner && (p ? !p.own : OWNER_CAN.has(permission))) || (m.role !== null && mayDo(kit, m.role, permission, m.allowed)); };
  const needsTwo = (permission: string) => NEEDS_TWO.has(permission) || ofPart(permission)?.own === false, permissions = () => [...Object.keys(PERMISSIONS), ...Object.values(parts).flatMap(p => Object.keys(p.permissions ?? {}))];
  const twoSteps = (me: Account) => { if (!me.twoStep) throw new NeedsTwoSteps(); };
  // Access follows the project's newest template, so taking a permission away works at once, for old rounds too.
  const may = async (who: Account | null, project: string, permission: string) => {
    const me = signedIn(who), m = await memberOf(me, project), kit = await hush(records.template(project));
    if (!can(m, kit, permission)) throw new NotForYou();
    if (m.owner || needsTwo(permission)) twoSteps(me);
    return { me, m, kit };
  };
  const seatsOf = (me: Account, collection: string) => db.all<Seat>("SELECT s.perspective, s.form, COALESCE(f.state <> 'draft', 0) AS sent FROM seats s LEFT JOIN forms f ON f.id = s.form WHERE s.collection = ? AND s.account = ?", [collection, me.id]);
  // Being asked for a form opens nothing. Only someone who sent theirs took part.
  const tookPart = (seats: Seat[]) => seats.some(s => s.sent === 1);
  const reaches = (m: Member, c: { groups?: { by: string; name: string }[] }, seats: Seat[]) => m.owner || m.reach === "all" || tookPart(seats) || (c.groups || []).some(g => (m.reach as { by: string; name: string }[]).some(r => r.by === g.by && r.name === g.name));
  const releases = (m: Member, kit: Template) => m.owner || (m.role !== null && m.role === kit.collection?.release?.by);
  // A permission about other people, for one collection.
  const mayFor = async (who: Account | null, collection: string, permission: string) => {
    const me = signedIn(who), c = await hush(records.collection(collection)), ready = await may(me, c.project, permission), seats = await seatsOf(me, collection);
    if (!reaches(ready.m, c, seats)) throw new NotForYou();
    return { ...ready, c, seats };
  };
  const ownerFor = async (who: Account | null, collection: string) => { const ready = await mayFor(who, collection, "setup"); if (!ready.m.owner) throw new NotForYou(); return ready; };
  const mayRelease = async (who: Account | null, collection: string) => {
    const me = signedIn(who), c = await hush(records.collection(collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, collection);
    if (!releases(m, kit) || !reaches(m, c, seats)) throw new NotForYou();
    twoSteps(me);
    return { me, m, kit, c };
  };
  // A form opens for the person it belongs to and nobody else: the account in its seat, or whoever holds its key.
  const myForm = async (who: Account | null, input: Input) => {
    if (input.key) {
      const [f] = await db.all<{ id: string }>("SELECT id FROM forms WHERE key = ?", [await fingerprint(input.key)]);
      if (!f) throw new NotForYou();
      return { form: f.id, person: null };
    }
    const me = signedIn(who), [seat] = await db.all<{ form: string; project: string }>("SELECT s.form, c.project FROM seats s JOIN collections c ON c.id = s.collection WHERE s.form = ? AND s.account = ? AND NOT EXISTS (SELECT 1 FROM forms f WHERE f.id = s.form AND f.moved IS NOT NULL)", [input.form ?? "", me.id]);
    if (!seat) throw new NotForYou();
    const m = await memberOf(me, seat.project);
    if (!can(m, await records.template(seat.project), "fill-form")) throw new NotForYou();
    // Whoever made a private link could have started with it. Once the person signs in, only their account opens the form.
    if ((await db.all("SELECT 1 FROM forms WHERE id = ? AND key IS NOT NULL", [seat.form])).length) await db.batch(onlyAccount(seat.form));
    return { form: seat.form, person: me };
  };
  const roleExists = (kit: Template, role: string | undefined) => { if (role !== undefined && !kit.organization?.roles?.some(r => r.id === role)) refuse(`This project has no role "${role}".`); };
  const anotherOwner = async (project: string, account: string) => { if (!(await db.all("SELECT 1 FROM members WHERE project = ? AND owner = 1 AND account <> ? LIMIT 1", [project, account])).length) refuse("A project needs at least one owner. Name another one first."); };
  // Checked again in the same step as the change, so two owners can't remove each other at the same moment.
  const ownersStay = "SELECT 1 FROM members a WHERE a.project = ? AND a.account = ? AND a.owner = 1 AND EXISTS (SELECT 1 FROM members b WHERE b.project = a.project AND b.owner = 1 AND (b.account <> ? OR ? = 1))";
  // An open invitation would undo a change, so every change takes them along: those sent to this person, and those they sent.
  const dropInvitations = (project: string, account: string): Statement => ({ sql: "DELETE FROM invitations WHERE used IS NULL AND project = ? AND (inviter = ? OR email = (SELECT email FROM members WHERE project = ? AND account = ?))", values: [project, account, project, account] });
  const identity = () => { if (!connectors.identity) throw new NotConnected("Sign-in"); return connectors.identity; };
  const formInput = { form: text, key: text };
  const result = async (kind: string, input: Input, ready: { kit: Template; c: { id: string; project: string; released: string | null } }) => (kind === "comparison" ? comparisonOf(ready.c.id) : kind === "answers" ? answersIn(ready.c) : teamsOf(ready.c));
  const comparisonOf = async (id: string) => { const { kit, collection } = await records.asCollection(id), r = compare(kit, collection); return { version: kit.version, ...r, notes: Object.fromEntries([kit.comparison!.direction.minus, kit.comparison!.direction.value].map(id => [id, Object.fromEntries(Object.entries((collection.submissions?.find(s => s.perspective === id)?.evidence ?? {}) as Record<string, string>).filter(([q]) => r.rows.some(x => x.id === q)))])),
    // Every form apart, so the reader can pick observers. All of it may be seen by whoever may see the comparison.
    forms: await withNames(id, { ...collection, submissions: sidesOnly(kit, collection.submissions ?? [], new Set(r.rows.map(x => x.id))) }), ...(collection.scope ? { scope: collection.scope } : {}) }; };
  // The smallest group is the larger of what the round promised and what the project asks now.
  const strictest = async (c: { project: string }, kit: Template): Promise<Template> => ({ ...kit, privacy: { ...kit.privacy, minGroup: Math.max(groupMinimum(kit), groupMinimum(await records.template(c.project))) } });
  const teamsOf = async (c: { id: string; project: string; released: string | null }) => {
    const { kit: own, responses } = await records.asResponses([c.id]), kit = await strictest(c, own);
    if (c.released) return { version: kit.version, sent: responses.length, closed: true, facts: teamFacts(kit, responses) };
    // While a round is open, group results would change by one person at a time. So only the official score shows, because it speaks for the place.
    // With two sides, even that would show one side before the other is in.
    const o = kit.organization?.perspectives?.length ? null : officialOf(kit, responses), s = o && scoreOne(kit, o.answers, o.stage);
    return { version: kit.version, sent: responses.length, closed: false, official: s ? { overall: s.overall, level: s.level, reasons: s.reasons } : null };
  };
  const action = <Ready>(a: Old<Ready>): Old<Ready> => a;

  const actions = {
    // ---------- Accounts and members ----------
    "copy.claim": action({
      who: "Whoever holds the setup key, once", input: group({ "setupKey!": words, "email!": words, "name!": words, "password!": words }),
      async check(_, i) { if (!settings.setupKey || (await fingerprint(i.setupKey)) !== (await fingerprint(settings.setupKey)) || (await db.all("SELECT 1 FROM keeper")).length) throw new NotForYou(); },
      async run(_, i) { const account = await newAccount(i); await db.batch([{ sql: "INSERT INTO keeper (one, account) VALUES (1, ?)", values: [account] }]); return { account }; },
    }),
    "copy.state": action({ who: "Anyone. It only says whether this copy has been set up", input: group({}), check: async () => null, run: async () => ({ claimed: (await db.all("SELECT 1 FROM keeper")).length > 0 }) }),
    "me": action({ who: "Anyone signed in", input: group({}), check: async me => signedIn(me), run: async me => ({ name: me.name, email: me.email, twoStep: me.twoStep, keeper: (await db.all("SELECT 1 FROM keeper WHERE account = ?", [me.id])).length > 0, projects: await db.all("SELECT p.id, p.name, p.example, m.owner, m.role FROM members m JOIN projects p ON p.id = m.project WHERE m.account = ? ORDER BY p.created", [me.id]) }) }),
    // What the screens need to know about a project: its words, and what this person may do. The rules about who sees what stay on the server.
    "project.read": action({
      who: "Anyone in the project", input: group({ "project!": words }),
      async check(who, i) { const me = signedIn(who), m = await memberOf(me, i.project); return { me, m, kit: await hush(records.template(i.project)) }; },
      async run({ me, m, kit }, i) {
        const [p] = await db.all<{ name: string; example: number }>("SELECT name, example FROM projects WHERE id = ?", [i.project]), may = permissions().filter(x => can(m, kit, x)), wide = may.some(x => ["setup", "comparisons", "coaching", "history", "team-reports", "totals"].includes(x));
        const { privacy, modules: _m, ...rest } = kit, mine = new Set((kit.organization?.perspectives || []).filter(x => x.role === m.role).map(x => x.id));
        // Someone who only fills in forms gets the words, and the questions of their own side.
        const shown = wide ? rest : { schema: kit.schema, id: kit.id, version: kit.version, identity: kit.identity, terms: kit.terms, organization: kit.organization, scales: kit.scales, sections: kit.sections, comparison: kit.comparison, collection: { scopes: kit.collection?.scopes, scopeSetBy: kit.collection?.scopeSetBy }, items: (kit.items || []).filter(q => !q.perspectives || q.perspectives.some(x => mine.has(x))) };
        return { id: i.project, name: p!.name, example: p!.example === 1, owner: m.owner, role: m.role, needsTwoStep: !me.twoStep && (m.owner || may.some(needsTwo)), may, parts: Object.fromEntries(Object.keys(parts).map(x => [x, on(kit, x)])), ...(m.owner || may.includes("setup") ? { broken } : {}), kit: { ...shown, privacy: { minGroup: groupMinimum(kit), anonymous: privacy?.anonymous === true } } };
      },
    }),
    "project.create": action({
      who: "The person this copy belongs to", note: "Started a project", input: group({ "name!": words, "template!": free }),
      check: async who => keeperOnly(who),
      async run(me, i) { const project = await records.createProject(i.name, i.template); await db.batch([{ sql: "INSERT INTO members (project, account, email, owner, role, allowed, reach) VALUES (?, ?, ?, 1, NULL, '[]', '\"all\"')", values: [project, me.id, me.email] }, named(project, me.id, me.name, me.email)]); return { project }; },
    }),
    "project.example": action({
      who: "The person this copy belongs to", note: "Opened an example", input: group({ "name!": words, situation: oneOf(...Object.keys(SITUATIONS)) }), check: async who => keeperOnly(who),
      async run(me, i) {
        const entry = (settings.library || []).find(l => l.name === i.name) ?? refuse("This copy has no template with that name."), { template } = entry;
        if (!template.items?.length) refuse("This template has no questions yet, so there is nothing to show.");
        const sample = !i.situation && entry.demo ? entry.demo : simulate(template, (i.situation ?? "good") as Situation), project = newId();
        await records.createExample(`${entry.name} (example, made up)`, template, sample, [{ sql: "INSERT INTO members (project, account, email, owner, role, allowed, reach) VALUES (?, ?, ?, 1, NULL, '[]', '\"all\"')", values: [project, me.id, me.email] }], project);
        return { project };
      },
    }),
    "member.invite": action({
      who: "A project owner", note: "Invited someone", input: group({ "project!": words, "email!": words, owner: yes, role: text, reach, person: text }),
      check: (me, i) => may(me, i.project, "setup"),
      async run({ me, m, kit }, i) {
        if (!m.owner) throw new NotForYou();
        roleExists(kit, i.role); if (!i.owner && !i.role) refuse("Choose a role, or make this person an owner.");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email)) refuse("This doesn't look like an email address.");
        // Someone who answered through a private link gets their results in the new account.
        if (i.person && !(await db.all("SELECT 1 FROM people WHERE project = ? AND id = ? AND NOT EXISTS (SELECT 1 FROM members m WHERE m.project = people.project AND m.account = people.id)", [i.project, i.person])).length) refuse("PACT can't find this person, or they already have an account.");
        if (i.person && (await db.all("SELECT 1 FROM members m JOIN seats a ON a.account = m.account JOIN seats b ON b.collection = a.collection AND b.perspective = a.perspective AND b.account = ? WHERE m.project = ? AND m.email = ?", [i.person, i.project, i.email.toLowerCase()])).length) refuse("This email belongs to someone who was asked for the same form. Each of them needs their own.");
        const key = newKey(), ends = new Date(now().getTime() + INVITE_DAYS * 864e5).toISOString();
        await db.batch([{ sql: "INSERT INTO invitations (key, project, email, owner, role, reach, inviter, ends, person) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", values: [await fingerprint(key), i.project, i.email.toLowerCase(), i.owner ? 1 : 0, i.role ?? null, JSON.stringify(i.reach ?? (i.owner ? "all" : [])), me.id, ends, i.person ?? null] }]);
        return { key, ends }; // shown once. A person sends it on.
      },
    }),
    "invitation.list": action({ who: "A project owner", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), async run({ m }, i) { if (!m.owner) throw new NotForYou(); return db.all("SELECT key AS invitation, email, owner, role, ends FROM invitations WHERE project = ? AND used IS NULL AND ends > ?", [i.project, time()]); } }),
    "invitation.cancel": action({ who: "A project owner", note: "Canceled an invitation", input: group({ "project!": words, "invitation!": words }), check: (me, i) => may(me, i.project, "setup"), async run({ m }, i) { if (!m.owner) throw new NotForYou(); await db.batch([{ sql: "DELETE FROM invitations WHERE key = ? AND project = ? AND used IS NULL", values: [i.invitation, i.project] }]); } }),
    "invitation.look": action({
      who: "Whoever holds the invitation", input: group({ "key!": words }),
      async check(_, i) { const [v] = await db.all<{ name: string; email: string }>("SELECT p.name, v.email FROM invitations v JOIN projects p ON p.id = v.project WHERE v.key = ? AND v.used IS NULL AND v.ends > ? AND EXISTS (SELECT 1 FROM members m WHERE m.project = v.project AND m.account = v.inviter AND m.owner = 1)", [await fingerprint(i.key), time()]); if (!v) throw new NotForYou(); return v; },
      run: async v => v,
    }),
    "invitation.accept": action({
      who: "Whoever holds the invitation. With an account, only the person it was sent to", input: group({ "key!": words, name: text, password: text }),
      async check(me, i) {
        const key = await fingerprint(i.key), [v] = await db.all<{ project: string; email: string; owner: number; role: string | null; reach: string; person: string | null }>("SELECT * FROM invitations v WHERE key = ? AND used IS NULL AND ends > ? AND EXISTS (SELECT 1 FROM members m WHERE m.project = v.project AND m.account = v.inviter AND m.owner = 1)", [key, time()]);
        if (!v || (me && me.email !== v.email)) throw new NotForYou();
        return { key, v };
      },
      async run({ key, v }, i, me) {
        // The invitation is used up first, so two people can't use it at once.
        const [used] = await db.batch([{ sql: "UPDATE invitations SET used = ? WHERE key = ? AND used IS NULL", values: [time(), key] }]);
        if (!used) throw new NotForYou();
        try {
          const account = me?.id ?? (await newAccount({ email: v.email, name: i.name, password: i.password }));
          await follow(v.project, v.email, account);
          if (v.person && !(await db.all("SELECT 1 FROM members WHERE project = ? AND account = ?", [v.project, v.person])).length) await db.batch([...takeOver(v.project, v.person, account), ...(await moveParts(v.project, v.person, account)), { sql: "DELETE FROM people WHERE project = ? AND id = ?", values: [v.project, v.person] }]);
          await db.batch([named(v.project, account, me?.name ?? i.name, v.email), { sql: "INSERT INTO members (project, account, email, owner, role, allowed, reach) VALUES (?, ?, ?, ?, ?, '[]', ?) ON CONFLICT (project, account) DO UPDATE SET owner = MAX(owner, excluded.owner), role = COALESCE(excluded.role, role), reach = CASE WHEN members.reach = '\"all\"' OR excluded.reach = '[]' THEN members.reach ELSE excluded.reach END", values: [v.project, account, v.email, v.owner, v.role, v.reach] }, logRow(account, v.project, "Joined")]);
          return { project: v.project };
        } catch (e) { await db.batch([{ sql: "UPDATE invitations SET used = NULL WHERE key = ?", values: [key] }]); throw e; }
      },
    }),
    "member.list": action({ who: "A project owner", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: async (_, i) => (await db.all<MemberRow & { account: string; email: string; name: string | null }>("SELECT m.account, m.email, m.owner, m.role, m.allowed, m.reach, p.name FROM members m LEFT JOIN people p ON p.project = m.project AND p.id = m.account WHERE m.project = ? ORDER BY m.rowid", [i.project])).map(m => ({ account: m.account, name: m.name ?? m.email, email: m.email, owner: m.owner === 1, role: m.role, allowed: JSON.parse(m.allowed), reach: JSON.parse(m.reach) })) }),
    "member.change": action({
      who: "A project owner", note: "Changed what someone may see", input: group({ "project!": words, "account!": words, owner: yes, role: text, reach, allowed: list(PERMISSION) }),
      check: (me, i) => may(me, i.project, "setup"),
      async run({ me, m, kit }, i) {
        if (!m.owner) throw new NotForYou();
        roleExists(kit, i.role); if (i.owner === false) await anotherOwner(i.project, i.account);
        const [was] = await db.all<MemberRow>("SELECT * FROM members WHERE project = ? AND account = ?", [i.project, i.account]);
        if (!was) return refuse("This person isn't in the project.");
        const role = i.role ?? was.role, extra = kit.privacy?.access?.find(a => a.role === role)?.whenAllowed || [], wrong = (i.allowed || []).find((p: string) => !extra.includes(p));
        if (wrong) refuse(`The template doesn't let an owner switch on "${wrong}" for this role.`);
        const stays = i.owner ?? was.owner === 1;
        await records.onlyIf(ownersStay, [i.project, me.id, i.account, stays ? 1 : 0], [dropInvitations(i.project, i.account), { sql: "UPDATE members SET owner = ?, role = ?, allowed = ?, reach = ? WHERE project = ? AND account = ?", values: [stays ? 1 : 0, role, i.allowed ? JSON.stringify(i.allowed) : i.role ? "[]" : was.allowed, i.reach ? JSON.stringify(i.reach) : was.reach, i.project, i.account] }]);
      },
    }),
    "member.remove": action({ who: "A project owner", note: "Removed someone", input: group({ "project!": words, "account!": words }), check: (me, i) => may(me, i.project, "setup"), async run({ me, m }, i) { if (!m.owner) throw new NotForYou(); await anotherOwner(i.project, i.account); await records.onlyIf(ownersStay, [i.project, me.id, i.account, 0], [dropInvitations(i.project, i.account), { sql: "DELETE FROM members WHERE project = ? AND account = ?", values: [i.project, i.account] }, { sql: "UPDATE passes SET closed = 1 WHERE person = ? AND collection IN (SELECT id FROM collections WHERE project = ?)", values: [i.account, i.project] }, { sql: "UPDATE forms SET key = NULL, moving = NULL WHERE person = ? AND collection IN (SELECT id FROM collections WHERE project = ?)", values: [i.account, i.project] }]); } }),
    "log.read": action({ who: "A project owner", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: (_, i) => db.all("SELECT at, account, what, about FROM log WHERE project = ? ORDER BY rowid DESC LIMIT 200", [i.project]) }),

    "copy.about": action({ who: "Anyone signed in", input: group({}), check: async me => signedIn(me), run: async me => ({ engine: ENGINE_VERSION, modified: settings.modified === true, ...((await db.all("SELECT 1 FROM keeper WHERE account = ?", [me.id])).length ? { parts: Object.values(parts).map(p => ({ id: p.id, name: p.name })), broken } : {}), templates: (settings.library || []).map(l => ({ name: l.name, id: l.template.id, version: l.template.version, questions: l.template.items?.length ?? 0 })) }) }),
    "copy.template": action({ who: "The person this copy belongs to", input: group({ "name!": words }), check: async who => keeperOnly(who), async run(_, i) { return (settings.library || []).find(l => l.name === i.name)?.template ?? refuse("This copy has no template with that name."); } }),

    // ---------- Backup, move and erase ----------
    "backup.make": action({ who: "The person this copy belongs to, for a project they own", note: "Made a backup", input: group({ "project!": words }), async check(who, i) { const me = await keeperOnly(who); if (!(await memberOf(me, i.project)).owner) throw new NotForYou(); return me; }, run: (_, i) => makeBackup(db, i.project, backupKey(), ENGINE_VERSION, time()) }),
    "backup.look": action({ who: "The person this copy belongs to", input: group({ "file!": file }), check: async who => keeperOnly(who), async run(_, i) { const inside = await opened(i.file); return { made: inside.made, engine: inside.engine, counts: countsOf(inside), without: await homeless(inside) }; } }),
    "backup.restore": action({
      who: "The person this copy belongs to", note: "Restored a backup", input: group({ "file!": file, leaveBehind: yes }), check: async who => keeperOnly(who),
      async run(me, i) {
        const inside = await opened(i.file), without = await homeless(inside);
        // Nothing is lost quietly. Somebody decides first, and the answer says it again.
        if (without.length && !i.leaveBehind) refuse(`This backup also holds information from parts that this copy doesn't have: ${without.map(w => `${w.name} (${w.lines} ${w.lines === 1 ? "line" : "lines"})`).join(", ")}. Add those parts first. Or bring back everything else, and keep the backup file.`);
        let counts: Record<string, number>;
        try { counts = await restore(db, inside); } catch (e) { return refuse(e instanceof Error && /^This (project|backup)/.test(e.message) ? e.message : "The backup couldn't be restored. Nothing was changed."); }
        // In a new place nobody has an account yet. The keeper gets in as an owner, and invites the others again. 
        await follow(inside.project, me.email, me.id);
        await db.batch([{ sql: "INSERT INTO members (project, account, email, owner, role, allowed, reach) VALUES (?, ?, ?, 1, NULL, '[]', '\"all\"') ON CONFLICT (project, account) DO UPDATE SET owner = 1", values: [inside.project, me.id, me.email] }]);
        const others = (inside.tables.members || []).filter(a => a.email !== me.email), known = await identity().known(others.map(a => a.account as string));
        // Nobody else has any rights yet. This list says who had what, so an owner can decide again: by changing the member, or with an invitation.
        return { project: inside.project, counts, without, giveAccessAgain: others.map(a => ({ account: known.includes(a.account as string) ? a.account : null, email: a.email, owner: a.owner === 1, role: a.role, reach: JSON.parse(a.reach as string), allowed: JSON.parse(a.allowed as string) })) };
      },
    }),
    "project.erase": action({
      who: "A project owner, who types the project's name", note: "Erased a project", input: group({ "project!": words, "typeTheName!": words }), check: (me, i) => may(me, i.project, "setup"),
      async run({ m }, i) { if (!m.owner) throw new NotForYou(); const [p] = await db.all<{ name: string }>("SELECT name FROM projects WHERE id = ?", [i.project]); if (p?.name !== i.typeTheName) refuse("Type the project's name exactly. Erasing can't be undone without a backup."); await db.batch(await eraseProject(db, i.project)); },
    }),
    "results.bring": action({
      who: "A project owner", note: "Brought in results from another tool", input: group({ "project!": words, "format!": free, "text!": file, "roundFor!": list(words) }), check: (me, i) => may(me, i.project, "setup"),
      async run({ m, kit }, i) {
        if (!m.owner) throw new NotForYou();
        if (kit.organization?.perspectives?.length || kit.privacy?.anonymous) refuse("Results can only be brought into a project that isn't anonymous and doesn't compare two sides.");
        const format = codeFormat(i.format, kit), found = findCodes(format, i.text), bad: string[] = [], rounds = new Map<string, Parameters<typeof records.bringIn>[1]>(), name = (type: string) => format.fields.find(f => f.type === type)!.name;
        const names = format.fields.filter(f => f.type === "text" && !f.named).map(f => f.name), wrong = i.roundFor.find((x: string) => !names.includes(x));
        if (wrong || !i.roundFor.length) refuse(`Choose what makes a round: ${names.join(", ")}.`);
        for (const code of found) {
          try {
            const { template, record: r } = decodeResult(kit, format, code), round = i.roundFor.map((x: string) => String(r[x] ?? "")).join(", ");
            if (!round.replace(/[, ]/g, "")) throw new Error("no round");
            rounds.set(round, [...(rounds.get(round) || []), { outside: `${i.project} ${r[name("id")]}_${r[name("attempt")]}`, madeWith: `${template.id} ${template.version}`, role: String(r[name("role")]), person: `from ${r[name("id")]}`, stage: String(r[name("stage")]), sent: String(r[name("date")]), answers: r[name("answers")] as Given }]);
          } catch { bad.push(`${code.slice(0, 24)}…`); }
        }
        const out: { round: string; collection: string; added: number; already: number }[] = [];
        for (const [label, list] of rounds) {
          const [open] = await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NULL AND version = ? AND stopped IS NULL AND json_extract(details, '$.label') = ? AND NOT EXISTS (SELECT 1 FROM forms f WHERE f.collection = collections.id AND f.outside IS NULL) AND NOT EXISTS (SELECT 1 FROM links k WHERE k.collection = collections.id) ORDER BY rowid DESC LIMIT 1", [i.project, kit.version, label]), known = await db.all<{ outside: string }>("SELECT outside FROM forms WHERE outside IN (SELECT value FROM json_each(?))", [JSON.stringify(list.map(x => x.outside))]);
          if (known.length === new Set(list.map(x => x.outside)).size) { out.push({ round: label, collection: open?.id ?? "", added: 0, already: list.length }); continue; }
          const collection = open?.id ?? (await records.openCollection({ project: i.project, label, subject: label }));
          out.push({ round: label, collection, ...(await records.bringIn(collection, list)) });
        }
        return { found: found.length, rounds: out, unreadable: bad, leftOut: format.fields.filter(f => (f.type === "text" && !i.roundFor.includes(f.name)) || f.type === "amount" || f.type === "plan").map(f => f.name) };
      },
    }),

    // ---------- Building ----------
    "template.check": action({ who: "Anyone signed in", input: group({ "file!": file }), check: async me => signedIn(me), run: async (_, i) => { const r = readTemplate(i.file, parts); return r.template ? { template: r.template, changes: r.changes } : { problems: r.problems }; } }),
    "template.share": action({ who: "Anyone in the project who may change settings", note: "Exported the template", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: async ({ kit }) => shareTemplate(kit) }),
    "parts.list": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: async ({ kit }) => ({ parts: partList(kit, parts), broken, missing: partsMissing(kit, parts).filter(x => !broken.some(b => b.id === x)), addOns: (kit.modules || []).filter(m => m.type === "add-on" || m.version !== undefined) }) }),
    "parts.switch": action({
      who: "A project owner", note: "Switched a part on or off", input: group({ "project!": words, "part!": words, "on!": yes }), check: (me, i) => may(me, i.project, "setup"),
      async run({ m, kit }, i) {
        if (!m.owner) throw new NotForYou();
        if (!aboutOf(parts, i.part)) refuse("This copy of PACT doesn't have this part, or the part isn't working right now.");
        const modules = (kit.modules || []).filter(x => x.id !== i.part), was = kit.modules?.find(x => x.id === i.part);
        await records.publishVersion(i.project, { ...kit, version: await nextFree(i.project, kit.version, true), modules: [...modules, { ...was, id: i.part, enabled: i.on }] });
      },
    }),
    "addon.look": action({ who: "A project owner", input: group({ "project!": words, "addOn!": free }), check: (me, i) => may(me, i.project, "setup"), async run({ m, kit }, i) { if (!m.owner) throw new NotForYou(); const { template, problems } = withAddOn(kit, i.addOn, ENGINE_VERSION, parts); return problems.length ? { problems } : { problems, changes: whatChanged(kit, template).map(c => c.at), never: NEVER, says: i.addOn as AddOn }; } }),
    "addon.install": action({
      who: "A project owner, after looking at it", note: "Installed an add-on", input: group({ "project!": words, "addOn!": free, "approved!": yes }), check: (me, i) => may(me, i.project, "setup"),
      async run({ m, kit }, i) { if (!m.owner) throw new NotForYou(); if (!i.approved) refuse("Look at what the add-on does, and approve it first."); const { template, problems } = withAddOn(kit, i.addOn, ENGINE_VERSION, parts); if (problems.length) throw new Refused(problems); const version = await nextFree(i.project, kit.version, true); await records.publishVersion(i.project, { ...template, version }); return { version }; },
    }),
    "addon.remove": action({ who: "A project owner", note: "Removed an add-on", input: group({ "project!": words, "id!": words }), check: (me, i) => may(me, i.project, "setup"), async run({ m, kit }, i) { if (!m.owner) throw new NotForYou(); if (!kit.modules?.some(x => x.id === i.id && (x.type === "add-on" || x.version !== undefined))) refuse("This project doesn't have that add-on."); const version = await nextFree(i.project, kit.version, true); await records.publishVersion(i.project, { ...withoutAddOn(kit, i.id), version }); return { version }; } }),
    "template.read": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: async ({ kit }) => kit }),
    "template.publish": action({ who: "Anyone in the project who may change settings", note: "Published a new version", input: group({ "project!": words, "template!": free, wordingConfirmed: yes }), check: (me, i) => may(me, i.project, "setup"),
      async run({ m, kit }, i) {
        // Who may see what is the owner's to change. Someone with only the setup permission can't give themselves more.
        if (!m.owner && JSON.stringify(whoSees(i.template)) !== JSON.stringify(whoSees(kit))) refuse("Only a project owner can change who may see what.");
        await records.publishVersion(i.project, i.template, i.wordingConfirmed === true);
      } }),
    // The shared draft. Saving never publishes, and two people can't overwrite each other: the second is told, and gets the newest.
    "draft.read": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), async run({ kit }, i) { const d = await working(i.project); return d ? { template: JSON.parse(d.body), base: d.base, revision: d.revision, at: d.at, by: d.name, published: kit } : { template: kit, base: kit.version, revision: 0, at: null, by: null, published: kit }; } }),
    "draft.save": action({
      who: "Anyone in the project who may change settings", input: group({ "project!": words, "template!": free, "revision!": whole, "base!": words }), check: (me, i) => may(me, i.project, "setup"),
      async run({ me, m, kit }, i) {
        const t = asRecord(i.template), body = JSON.stringify(t);
        if (body.length > MOST_DRAFT) refuse("This project is too large to save.");
        let deep = 0, most = 0; for (const ch of body.replace(/"(?:[^"\\]|\\.)*"/g, "")) { if (ch === "{" || ch === "[") most = Math.max(most, ++deep); else if (ch === "}" || ch === "]") deep--; } if (most > 200) refuse("This project has settings inside settings, too deep to save.");
        if (t.id !== kit.id) refuse("This draft belongs to another template.");
        // A page that has been open since before somebody else published must not put its old project on top.
        const now = await working(i.project); if (i.base !== (now?.base ?? kit.version)) throw new Changed();
        if (!m.owner && JSON.stringify(whoSees(t as Partial<Template>)) !== JSON.stringify(whoSees((now ? JSON.parse(now.body) : kit) as Template))) refuse("Only a project owner can change who may see what.");
        await records.onlyIf("SELECT 1 WHERE COALESCE((SELECT revision FROM workings WHERE project = ?), 0) = ?", [i.project, i.revision], [{ sql: "INSERT INTO workings (project, base, body, revision, at, account) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT (project) DO UPDATE SET body = excluded.body, revision = revision + 1, at = excluded.at, account = excluded.account", values: [i.project, kit.version, body, time(), me.id] }]);
        return { revision: i.revision + 1, problems: checkTemplate(t, parts) };
      },
    }),
    "draft.drop": action({ who: "Anyone in the project who may change settings", note: "Threw a draft away", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), async run(_, i) { await db.batch([{ sql: "DELETE FROM workings WHERE project = ?", values: [i.project] }]); } }),
    "draft.publish": action({
      who: "Anyone in the project who may change settings", note: "Published a new version", input: group({ "project!": words, "revision!": whole, "version!": words, wordingConfirmed: yes }), check: (me, i) => may(me, i.project, "setup"),
      async run({ m, kit }, i) {
        const d = await working(i.project); if (!d || d.revision !== i.revision) throw new Changed();
        const template = { ...JSON.parse(d.body), version: i.version } as Template;
        if (!m.owner && JSON.stringify(whoSees(template)) !== JSON.stringify(whoSees(kit))) refuse("Only a project owner can change who may see what.");
        if (d.base !== kit.version) refuse("Someone published another version in the meantime. Look at what changed first.");
        await records.publishVersion(i.project, template, i.wordingConfirmed === true); await db.batch([{ sql: "DELETE FROM workings WHERE project = ? AND revision = ?", values: [i.project, i.revision] }]);
        return { version: i.version };
      },
    }),
    // After somebody else published, the draft goes on from their version.
    "draft.rebase": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words, "revision!": whole }), check: (me, i) => may(me, i.project, "setup"), async run({ kit }, i) { await records.onlyIf("SELECT 1 FROM workings WHERE project = ? AND revision = ?", [i.project, i.revision], [{ sql: "UPDATE workings SET base = ? WHERE project = ?", values: [kit.version, i.project] }]); } }),
    "version.list": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: (_, i) => records.versions(i.project) }),
    "version.read": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words, "version!": words }), check: (me, i) => may(me, i.project, "setup"), run: (_, i) => records.template(i.project, i.version) }),
    "version.use": action({ who: "A project owner", note: "Went back to another version", input: group({ "project!": words, "version!": words }), check: (me, i) => may(me, i.project, "setup"), async run({ m }, i) { if (!m.owner) throw new NotForYou(); await records.useVersion(i.project, i.version); } }),
    // Arranging a dashboard changes no question and no rule, so it takes effect at once, as a small new version.
    "layout.save": action({
      who: "Anyone in the project who may change settings", note: "Arranged a dashboard", input: group({ "project!": words, "layouts!": free, "version!": words }), check: (me, i) => may(me, i.project, "setup"),
      async run({ kit }, i) {
        if (i.version !== kit.version) throw new Changed();
        const version = await nextFree(i.project, kit.version, false);
        await records.publishVersion(i.project, { ...kit, layouts: i.layouts, version } as Template); await db.batch([{ sql: "UPDATE workings SET base = CASE WHEN base = ? THEN ? ELSE base END, body = json_set(body, '$.layouts', json(?)), revision = revision + 1 WHERE project = ?", values: [kit.version, version, JSON.stringify(i.layouts), i.project] }]); // a draft from before another change still has to be looked at
        return { version };
      },
    }),
    "collection.open": action({ who: "Anyone in the project who may change settings", note: "Opened a round", input: group({ "project!": words, "label!": words, round: whole, subject: text, event: text, scope: text, groups: list(group({ "by!": words, "name!": words })) }), check: (me, i) => may(me, i.project, "setup"), run: async (_, i) => ({ collection: await records.openCollection(i as never) }) }),
    "seat.give": action({
      who: "Anyone in the project who may change settings", note: "Asked someone for a form", input: group({ "collection!": words, "perspective!": words, "account!": words }), check: (me, i) => mayFor(me, i.collection, "setup"),
      async run({ c }, i) {
        const side = c.kit.organization?.perspectives?.find(p => p.id === i.perspective), [m] = await db.all<{ role: string | null }>("SELECT role FROM members WHERE project = ? AND account = ?", [c.project, i.account]);
        if (!side || !m || m.role !== side.role) refuse("This side belongs to another role, or the person isn't in the project.");
        const several = (c.kit.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed === true;
        if (c.released) refuse("The results of this round are out, so nobody can be added.");
        if ((await db.all("SELECT 1 FROM seats WHERE collection = ? AND perspective = ?" + (several ? " AND account = ?" : ""), [i.collection, i.perspective, ...(several ? [i.account] : [])])).length) refuse("Someone was already asked for this form.");
        await records.onlyIf("SELECT 1 FROM collections c WHERE id = ? AND released IS NULL AND (? = 1 OR NOT EXISTS (SELECT 1 FROM seats s WHERE s.collection = c.id AND s.perspective = ?))", [i.collection, several ? 1 : 0, i.perspective], [{ sql: "INSERT INTO seats (collection, perspective, account) VALUES (?, ?, ?)", values: [i.collection, i.perspective, i.account] }]);
      },
    }),
    "link.make": action({
      who: "Anyone in the project who may change settings", note: "Made a form link", input: group({ "collection!": words, role: text }), check: (me, i) => mayFor(me, i.collection, "setup"),
      async run({ c }, i) {
        if (c.kit.organization?.perspectives?.length) refuse("This project compares named people, so each form needs an invitation.");
        roleExists(c.kit, i.role); if (c.kit.organization?.roles?.length && !i.role) refuse("Choose which role the link is for.");
        if ((await db.all("SELECT 1 FROM forms WHERE collection = ? AND outside IS NOT NULL LIMIT 1", [i.collection])).length) refuse("This round holds results from another tool, so nobody can fill in a form here. Start a new round.");
        const key = newKey(); await records.onlyIf("SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM forms WHERE collection = ? AND outside IS NOT NULL)", [i.collection], [{ sql: "INSERT INTO links (key, collection, role) VALUES (?, ?, ?)", values: [await fingerprint(key), i.collection, i.role ?? null] }]); return { key };
      },
    }),

    "link.list": action({ who: "Anyone in the project who may change settings", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "setup"), run: ({ c }) => db.all("SELECT key AS link, role, closed FROM links WHERE collection = ? ORDER BY rowid", [c.id]) }),
    "link.close": action({ who: "Anyone in the project who may change settings", note: "Closed a form link", input: group({ "collection!": words, "link!": words }), check: (me, i) => mayFor(me, i.collection, "setup"), async run({ c }, i) { await db.batch([{ sql: "UPDATE links SET closed = 1 WHERE key = ? AND collection = ?", values: [i.link, c.id] }]); } }),
    // A private link for one person's form on one side (decision D45). The key is shown once, and a person sends it on.
    "pass.make": action({
      who: "Anyone in the project who may change settings", note: "Made a private link", input: group({ "collection!": words, "perspective!": words, name: words, email: text, person: text }), check: (me, i) => mayFor(me, i.collection, "setup"),
      async run({ c }, i) {
        const side = c.kit.organization?.perspectives?.find(p => p.id === i.perspective) ?? refuse("This project has no such side."), several = (c.kit.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed === true;
        if ((c.kit.collection as { invitation?: { requireSignIn?: boolean } } | undefined)?.invitation?.requireSignIn) refuse("This project asks everyone to sign in, so it has no private links.");
        if (c.released) refuse("The results of this round are out, so nobody can be added.");
        const [known] = i.person ? await db.all<{ role: string | null; member: number }>("SELECT COALESCE(m.role, p.role) AS role, m.account IS NOT NULL AS member FROM people p LEFT JOIN members m ON m.project = p.project AND m.account = p.id WHERE p.project = ? AND p.id = ?", [c.project, i.person]) : [];
        if (i.person ? !known || known.role !== side.role : !i.name?.trim()) refuse(i.person ? "This side belongs to another role, or the person isn't in the project." : "Say who the form is for.");
        if ((await db.all("SELECT 1 FROM seats WHERE collection = ? AND perspective = ?" + (several ? " AND account = ?" : ""), [c.id, side.id, ...(several ? [i.person ?? ""] : [])])).length) refuse("Someone was already asked for this form.");
        const person = i.person ?? newId(), key = newKey();
        await records.onlyIf("SELECT 1 FROM collections c WHERE id = ? AND released IS NULL AND (? = 1 OR NOT EXISTS (SELECT 1 FROM seats s WHERE s.collection = c.id AND s.perspective = ?))", [c.id, several ? 1 : 0, side.id], [...(i.person ? [] : [named(c.project, person, i.name.trim(), i.email?.trim() || null, side.role)]), { sql: "INSERT INTO seats (collection, perspective, account) VALUES (?, ?, ?)", values: [c.id, side.id, person] }, { sql: "INSERT INTO passes (key, collection, perspective, person, made) VALUES (?, ?, ?, ?, ?)", values: [await fingerprint(key), c.id, side.id, person, time()] }]);
        return { key, person };
      },
    }),
    // A new link shuts out the old device, and empties what wasn't sent: whoever makes the link could open it first, and nobody may read a draft that isn't theirs.
    "pass.renew": action({
      who: "Anyone in the project who may change settings", note: "Made a new private link", input: group({ "collection!": words, "perspective!": words, "person!": words }), check: (me, i) => mayFor(me, i.collection, "setup"),
      async run({ c }, i) {
        const [seat] = await db.all<{ form: string | null; state: string | null }>("SELECT s.form, f.state FROM seats s LEFT JOIN forms f ON f.id = s.form WHERE s.collection = ? AND s.perspective = ? AND s.account = ? AND (EXISTS (SELECT 1 FROM passes p WHERE p.collection = s.collection AND p.perspective = s.perspective AND p.person = s.account) OR NOT EXISTS (SELECT 1 FROM members m WHERE m.project = ? AND m.account = s.account))", [c.id, i.perspective, i.person, c.project]), here = [c.id, i.perspective, i.person], mine = "(SELECT form FROM seats WHERE collection = ? AND perspective = ? AND account = ?)";
        if (!seat) return refuse("PACT can't find a private link for this person.");
        if (seat.state && seat.state !== "draft") refuse("This form is already sent. Open it again first, then make a new link.");
        const key = newKey();
        // The form is looked up inside the same step, because the person may be starting it at this very moment.
        await records.onlyIf(`SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM forms WHERE id = ${mine} AND state <> 'draft')`, here, [{ sql: "UPDATE passes SET closed = 1 WHERE collection = ? AND perspective = ? AND person = ?", values: [c.id, i.perspective, i.person] }, { sql: "INSERT INTO passes (key, collection, perspective, person, made) VALUES (?, ?, ?, ?, ?)", values: [await fingerprint(key), c.id, i.perspective, i.person, time()] },
          { sql: `DELETE FROM history WHERE about IN (SELECT id FROM requests WHERE form = ${mine})`, values: here }, { sql: `DELETE FROM requests WHERE form = ${mine}`, values: here }, { sql: `UPDATE forms SET key = NULL, moving = NULL, revision = revision + 1, draft = '{"answers":{},"notes":{}}' WHERE id = ${mine}`, values: here }]);
        return { key };
      },
    }),
    // Everyone who was asked in one round, and how far they are. Never what they wrote.
    "seat.list": action({
      who: "Anyone in the project who may change settings", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "setup"),
      run: async ({ c }) => (await db.all<{ perspective: string; person: string; name: string | null; email: string | null; state: string | null; member: number; asked: string | null; pass: number; began: number }>("SELECT s.perspective, s.account AS person, p.name, p.email, f.state, m.account IS NOT NULL AS member, (SELECT MAX(asked) FROM passes x WHERE x.collection = s.collection AND x.perspective = s.perspective AND x.person = s.account AND x.closed = 0) AS asked, EXISTS (SELECT 1 FROM passes x WHERE x.collection = s.collection AND x.perspective = s.perspective AND x.person = s.account) AS pass, EXISTS (SELECT 1 FROM passes x WHERE x.collection = s.collection AND x.perspective = s.perspective AND x.person = s.account AND x.closed = 0 AND x.began IS NOT NULL) AS began FROM seats s JOIN collections c ON c.id = s.collection LEFT JOIN forms f ON f.id = s.form LEFT JOIN people p ON p.project = c.project AND p.id = s.account LEFT JOIN members m ON m.project = c.project AND m.account = s.account WHERE s.collection = ? ORDER BY s.rowid", [c.id]))
        .map(s => ({ side: s.perspective, person: s.person, name: s.name ?? s.email ?? "", email: s.email, account: s.member === 1, link: s.pass === 1 || s.member === 0, opened: s.began === 1, asked: s.asked, state: s.state === null ? "asked" : s.state === "draft" ? "started" : "sent" })),
    }),
    "people.list": action({ who: "Anyone in the project who may change settings", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "setup"), run: (_, i) => db.all("SELECT p.id, p.name, p.email, COALESCE(m.role, p.role) AS role, m.account IS NOT NULL AS account FROM people p LEFT JOIN members m ON m.project = p.project AND m.account = p.id WHERE p.project = ? AND COALESCE(m.role, p.role) IS NOT NULL ORDER BY p.name", [i.project]) }),
    "form.mine": action({
      who: "Anyone in the project. It lists only their own forms", input: group({ "project!": words }), async check(who, i) { const me = signedIn(who); await memberOf(me, i.project); return me; },
      run: async (me, i) => (await db.all<{ collection: string; perspective: string; form: string | null; state: string | null; details: string; version: string; released: string | null; sent: string | null }>("SELECT s.collection, s.perspective, s.form, f.state, f.sent, c.details, c.version, c.released FROM seats s JOIN collections c ON c.id = s.collection LEFT JOIN forms f ON f.id = s.form WHERE s.account = ? AND c.project = ? ORDER BY c.rowid DESC", [me.id, i.project])).map(s => { const d = JSON.parse(s.details); return { collection: s.collection, side: s.perspective, form: s.form, label: d.label, subject: d.subject ?? null, state: s.state === null ? "asked" : s.state === "draft" ? "started" : "sent", sent: s.sent, released: s.released !== null }; }),
    }),
    // Every round, for people who run the project or see results. Counts only, while a round is open.
    "collection.list": action({
      who: "Anyone who may change settings or see results", input: group({ "project!": words }),
      async check(who, i) { const me = signedIn(who), m = await memberOf(me, i.project), kit = await hush(records.template(i.project)); if (!SEES_ROUNDS.some(x => can(m, kit, x))) throw new NotForYou(); if (m.owner || SEES_ROUNDS.some(x => NEEDS_TWO.has(x) && can(m, kit, x))) twoSteps(me); return { me, m, kit }; },
      async run({ me, m, kit }, i) {
        const rows = await db.all<{ id: string; version: string; details: string; created: string; released: string | null; stopped: string | null; sent: number; started: number; seats: number; asked: number; outside: number }>("SELECT c.id, c.version, c.details, c.created, c.released, c.stopped, (SELECT COUNT(*) FROM forms f WHERE f.collection = c.id AND f.state <> 'draft') AS sent, (SELECT COUNT(*) FROM forms f WHERE f.collection = c.id AND f.state = 'draft') AS started, (SELECT COUNT(*) FROM seats s WHERE s.collection = c.id) AS seats, (SELECT COUNT(*) FROM passes p WHERE p.collection = c.id AND p.closed = 0 AND p.asked IS NOT NULL AND NOT EXISTS (SELECT 1 FROM forms f WHERE f.collection = p.collection AND f.perspective = p.perspective AND f.person = p.person AND f.state <> 'draft')) AS asked, EXISTS (SELECT 1 FROM forms f WHERE f.collection = c.id AND f.outside IS NOT NULL) AS outside FROM collections c WHERE c.project = ? ORDER BY c.rowid DESC", [i.project]);
        const mine = await db.all<{ collection: string; perspective: string; form: string | null; sent: number }>("SELECT s.collection, s.perspective, s.form, COALESCE(f.state <> 'draft', 0) AS sent FROM seats s LEFT JOIN forms f ON f.id = s.form JOIN collections c ON c.id = s.collection WHERE s.account = ? AND c.project = ?", [me.id, i.project]);
        // Someone who may only see totals gets no name, and no count of one round either.
        const detail = SEES_ROUNDS.some(x => x !== "totals" && can(m, kit, x)), two = Boolean(kit.organization?.perspectives?.length);
        const names = can(m, kit, "comparisons") || can(m, kit, "setup") ? await db.all<{ collection: string; perspective: string; name: string }>("SELECT f.collection, f.perspective, p.name FROM forms f JOIN collections c ON c.id = f.collection JOIN people p ON p.project = c.project AND p.id = f.person WHERE c.project = ? AND f.perspective IS NOT NULL UNION SELECT s.collection, s.perspective, p.name FROM seats s JOIN collections c ON c.id = s.collection JOIN people p ON p.project = c.project AND p.id = s.account WHERE c.project = ?", [i.project, i.project]) : [];
        return rows.map(r => ({ ...r, d: JSON.parse(r.details) })).filter(r => reaches(m, r.d, mine.filter(s => s.collection === r.id))).map(({ d, details: _d, ...r }) => !detail ? { id: r.id, version: r.version, created: r.created.slice(0, 10), released: r.released, stopped: r.stopped, outside: false, label: two ? null : d.label, round: d.round ?? null, subject: null, scope: null, groups: [], people: [], release: false, sent: null, started: null, seats: 0, asked: 0 } : ({ ...r, outside: r.outside === 1, label: d.label, round: d.round ?? null, subject: d.subject ?? null, scope: d.scope ?? null, groups: d.groups ?? [], people: names.filter(n => n.collection === r.id).map(n => ({ side: n.perspective, name: n.name })), release: releases(m, kit) }));
      },
    }),
    "request.list": action({ part: "requests", who: "Those who may coach these people, once every side is sent", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "coaching"), run: async ({ me, m }, i) => requestsFor(me, m, i.project) }),
    "request.status": action({
      part: "requests", who: "Those who may coach these people, once every side is sent", note: "Changed the status of a request", input: group({ "project!": words, "request!": words, "status!": words, note: text }), check: (me, i) => may(me, i.project, "coaching"),
      async run({ me, m, kit }, i) { if (!(await requestsFor(me, m, i.project)).some(r => r.id === i.request)) throw new NotForYou(); const allowed = (kit.collection?.supportRequests as { statuses?: string[] } | undefined)?.statuses ?? DEFAULT_STATUSES; if (!allowed.includes(i.status)) refuse(`Choose one of: ${allowed.join(", ")}.`); await records.setStatus(i.request, i.status, i.note); },
    }),

    // ---------- Filling in ----------
    // What a link says before anybody starts: what it is for, how long it takes, and who will see the answers.
    "link.look": action({
      who: "Whoever holds a form link", input: group({ "link!": words }), async check(_, i) { const [l] = await db.all<{ collection: string; role: string | null; closed: number }>("SELECT collection, role, closed FROM links WHERE key = ?", [await fingerprint(i.link)]); if (!l) throw new NotForYou(); return l; },
      async run(l) { const c = await records.collection(l.collection); return l.closed || c.released || c.stopped ? { state: "closed" } : { state: "open", ...welcomeOf(c.kit, c, l.role, null) }; },
    }),
    "pass.look": action({
      who: "Whoever holds a private link", input: group({ "key!": words }), check: (_, i) => passOf(i.key),
      // Once it is in use, it says nothing more. Not even whose it is.
      async run(p) { if (p.state && p.state !== "draft") return { state: "sent" }; if (p.closed) return { state: "closed" }; if (p.began) return { state: "taken", asked: p.asked !== null }; const c = await records.collection(p.collection); return c.released ? { state: "closed" } : { state: "new", name: p.name.split(/\s+/)[0], ...welcomeOf(c.kit, c, c.kit.organization?.perspectives?.find(x => x.id === p.perspective)?.role ?? null, p.perspective) }; },
    }),
    // Tapping "yes, that's me". The first device to do it keeps the form. Opening the link alone does nothing, because mail programs open links by themselves.
    "pass.start": action({
      who: "Whoever holds a private link nobody has used", input: group({ "key!": words, scope: text }), check: (_, i) => passOf(i.key),
      async run(p, i) {
        if (p.began || p.closed || (p.state && p.state !== "draft")) refuse("This form is already open on another device.");
        const c = await records.collection(p.collection), role = c.kit.organization!.perspectives!.find(x => x.id === p.perspective)!.role, key = newKey(), mark = await fingerprint(key), at = await fingerprint(i.key);
        if (!p.form) mustChoose(c, p.perspective, i.scope);
        const mine = async () => p.form ?? (await db.all<{ id: string }>("SELECT id FROM forms WHERE collection = ? AND perspective = ? AND person = ?", [c.id, p.perspective, p.person]))[0]?.id;
        let form = await mine();
        // Two devices at the very same moment: one starts the form, and only one of them gets to keep it.
        if (!form) try { form = await records.startForm({ collection: c.id, role, perspective: p.perspective, person: p.person, ...(i.scope ? { scope: i.scope } : {}) }); } catch (e) { form = await mine(); if (!form) throw e; }
        await records.onlyIf("SELECT 1 FROM passes WHERE key = ? AND began IS NULL AND closed = 0 AND EXISTS (SELECT 1 FROM forms WHERE id = ? AND state = 'draft' AND key IS NULL)", [at, form], [{ sql: "UPDATE passes SET began = ? WHERE key = ?", values: [time(), at] }, { sql: "UPDATE seats SET form = ? WHERE collection = ? AND perspective = ? AND account = ?", values: [form, c.id, p.perspective, p.person] }, { sql: "UPDATE forms SET key = ? WHERE id = ?", values: [mark, form] }]);
        return { key };
      },
    }),
    "pass.ask": action({ who: "Whoever holds a private link", input: group({ "key!": words }), check: (_, i) => passOf(i.key), async run(p, i) { if (!p.closed && (!p.state || p.state === "draft")) await db.batch([{ sql: "UPDATE passes SET asked = ? WHERE key = ? AND asked IS NULL", values: [time(), await fingerprint(i.key)] }]); } }),
    // Taking an unfinished form along to another device.
    "form.move": action({
      who: "The device that holds the form", input: group({ "key!": words }), check: myForm,
      async run({ form }) { const move = newKey(), ends = new Date(now().getTime() + MOVE_MINUTES * 60000).toISOString(); await records.onlyIf("SELECT 1 FROM forms WHERE id = ? AND state = 'draft'", [form], [{ sql: "UPDATE forms SET moving = ?, moving_ends = ? WHERE id = ?", values: [await fingerprint(move), ends, form] }]); return { move, ends }; },
    }),
    "form.arrive": action({
      who: "Whoever scans the picture code, once, within minutes", input: group({ "move!": words }),
      async check(_, i) { const [f] = await db.all<{ id: string }>("SELECT id FROM forms WHERE moving = ? AND moving_ends > ? AND state = 'draft'", [await fingerprint(i.move), time()]); if (!f) throw new NotForYou(); return f; },
      async run(f, i) { const key = newKey(), mark = await fingerprint(i.move); await records.onlyIf("SELECT 1 FROM forms WHERE id = ? AND moving = ?", [f.id, mark], [{ sql: "UPDATE forms SET key = ?, moving = NULL, moving_ends = NULL WHERE id = ?", values: [await fingerprint(key), f.id] }]); return { key }; },
    }),
    "form.begin": action({
      who: "Whoever holds a form link", input: group({ "link!": words, stage: text, scope: text, again: text }),
      async check(_, i) { const [l] = await db.all<{ collection: string; role: string | null }>("SELECT collection, role FROM links WHERE key = ? AND closed = 0", [await fingerprint(i.link)]); if (!l) throw new NotForYou(); return l; },
      async run(l, i) {
        const c = await records.collection(l.collection), anonymous = c.kit.privacy?.anonymous === true;
        // Someone who answers again can show their old key, so their newest answers count. An anonymous project never links two forms.
        const [old] = i.again && !anonymous ? await db.all<{ person: string | null; collection: string }>("SELECT person, collection FROM forms WHERE key = ?", [await fingerprint(i.again)]) : [];
        const key = newKey(), person = anonymous ? undefined : old?.collection === l.collection && old.person ? old.person : newId();
        const form = await records.startForm({ collection: l.collection, ...(l.role ? { role: l.role } : {}), ...(person ? { person } : {}), ...(i.stage ? { stage: i.stage } : {}), ...(i.scope ? { scope: i.scope } : {}) });
        await db.batch([{ sql: "UPDATE forms SET key = ? WHERE id = ?", values: [await fingerprint(key), form] }]);
        return { key };
      },
    }),
    "seat.begin": action({
      who: "The person asked for this form", input: group({ "collection!": words, "perspective!": words, scope: text }),
      async check(who, i) {
        const me = signedIn(who), seat = (await seatsOf(me, i.collection)).find(s => s.perspective === i.perspective);
        if (!seat) throw new NotForYou();
        const c = await records.collection(i.collection), m = await memberOf(me, c.project);
        if (!can(m, await records.template(c.project), "fill-form")) throw new NotForYou();
        return { me, m, c, seat };
      },
      async run({ me, m, seat }, i) {
        if (seat.form) { await db.batch(onlyAccount(seat.form)); return { form: seat.form }; }
        mustChoose(await records.collection(i.collection), i.perspective, i.scope);
        const form = await records.startForm({ collection: i.collection, role: m.role!, perspective: i.perspective, person: me.id, ...(i.scope ? { scope: i.scope } : {}) });
        await db.batch([{ sql: "UPDATE seats SET form = ? WHERE collection = ? AND perspective = ? AND account = ?", values: [form, i.collection, i.perspective, me.id] }, ...onlyAccount(form)]);
        return { form };
      },
    }),
    "form.read": action({ who: "The person whose form it is", input: group(formInput), check: myForm, async run({ form }) {
      const f = await records.form(form), c = await records.collection(f.collection), { kit } = c, asks = f.state === "draft" ? [] : await db.all<{ id: string; details: string }>("SELECT id, details FROM requests WHERE form = ? ORDER BY rowid", [form]);
      return { ...(await records.readForm(form)), welcome: welcomeOf(kit, c, f.role, f.perspective), stage: f.stage, scope: f.scope, side: f.perspective, role: f.role, notesStay: kit.privacy?.notesStayOnDevice === true && !f.perspective, anonymous: kit.privacy?.anonymous === true, evidencePrompt: (kit.organization?.perspectives?.find(x => x.id === f.perspective) as { evidencePrompt?: string } | undefined)?.evidencePrompt ?? null, leftOut: f.scope ? questionsFor(kit, f.perspective ? { perspective: f.perspective } : {}).length - questionsFor(kit, { scope: f.scope, ...(f.perspective ? { perspective: f.perspective } : {}) }).length : 0, may: { result: f.state !== "draft" && f.role !== null && on(kit, "scores") && mayDo(kit, f.role, "own-result"), ask: on(kit, "requests") && (!kit.collection?.supportRequests?.from || kit.collection.supportRequests.from.includes(f.perspective ?? "")) },
        kit: { id: kit.id, version: kit.version, scales: kit.scales, sections: kit.sections, stages: kit.stages, terms: kit.terms, organization: { perspectives: kit.organization?.perspectives }, collection: { scopes: kit.collection?.scopes, supportRequests: kit.collection?.supportRequests }, rules: (kit.rules || []).filter(r => r.kind === "require"), content: (kit.content || []).filter(x => ["section-tip", "definitions", "process"].includes(x.type)) },
        requests: await Promise.all(asks.map(async r => ({ id: r.id, ...JSON.parse(r.details), history: await records.history(r.id) }))) };
    } }),
    "form.save": action({ who: "The person whose form it is", input: group({ ...formInput, "revision!": whole, "answers!": free, notes: free }), check: myForm, run: async ({ form }, i) => ({ revision: await records.saveDraft(form, i.revision, asRecord(i.answers) as Given, asWords(i.notes)) }) }),
    "form.send": action({ who: "The person whose form it is", input: group({ ...formInput, "revision!": whole }), check: myForm, run: ({ form }, i) => records.sendForm(form, i.revision) }),
    "form.help": action({ part: "requests", who: "The person whose form it is", input: group({ ...formInput, "item!": words, "type!": words, "request!": words, issue: text, impact: text, priority: text }), check: myForm, async run({ form }, { form: _f, key: _k, ...request }) { await records.askForHelp(form, request as never); } }),
    "result.own": action({
      part: "scores", who: "The person whose form it is, if their role may see it", input: group(formInput),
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

    // ---------- Results ----------
    "form.reopen": action({
      who: "The role that releases results, or a project owner", note: "Opened a form again", input: group({ "collection!": words, "perspective!": words, person: text }), check: (me, i) => mayRelease(me, i.collection),
      async run({ c }, i) { const found = await db.all<{ id: string }>(`SELECT id FROM forms WHERE collection = ? AND perspective = ?${i.person ? " AND person = ?" : ""}`, [c.id, i.perspective, ...(i.person ? [i.person] : [])]), [f] = found; if (!f) return refuse("There is no form for this side yet."); if (found.length > 1) refuse("Several people filled in this side. Choose whose form to open."); await records.reopenForm(f.id); },
    }),
    "collection.release": action({ who: "The role that releases results, or a project owner", note: "Released results", input: group({ "collection!": words }), check: (me, i) => mayRelease(me, i.collection), run: async ({ c }) => { await records.release(c.id); } }),
    // The words and rules one round was made with. An older round keeps its own, whatever changed since.
    "collection.kit": action({
      who: "Anyone who may see a result of that round", input: group({ "collection!": words }),
      async check(who, i) { const me = signedIn(who), c = await hush(records.collection(i.collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, c.id), others = ["comparisons", "team-reports", "totals"].some(x => can(m, kit, x)) && reaches(m, c, seats); if (!others && !(tookPart(seats) && c.released && can(m, kit, "own-comparison"))) throw new NotForYou(); if (others) twoSteps(me); return c; },
      run: async c => plainKit(c.kit),
    }),
    "comparison.read": action({
      part: "two-sides", who: "Both people after release. The role that releases, once both forms are sent", input: group({ "collection!": words }),
      async check(who, i) {
        const me = signedIn(who), c = await hush(records.collection(i.collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, c.id);
        const others = can(m, kit, "comparisons") && reaches(m, c, seats), own = tookPart(seats) && can(m, kit, "own-comparison");
        if (!c.kit.comparison || !(others || (own && c.released))) throw new NotForYou();
        if (others) twoSteps(me);
        return { c, early: others && releases(m, kit), busy: seats.some(s => !s.sent) };
      },
      async run({ c, early, busy }) {
        if (c.released) return comparisonOf(c.id);
        if (!early) return { status: "not released" };
        const r = await comparisonOf(c.id);
        // Before everyone who was asked has sent theirs, the answers stay closed. Only that something urgent waits is said, and not to someone who still has to give their own view.
        if (await everyoneIn(c.id) && r.status === "compared") return r;
        return { status: "waiting", excluded: r.excluded.length ? r.excluded : [{ perspective: c.kit.comparison!.direction.minus, reason: "Not sent yet." }], urgent: !busy && (r.status === "compared" ? r.ranked : r.urgent).some(u => u.reasons.some(x => x.tier === urgentTier(c.kit))) };
      },
    }),
    // Everyone this person is responsible for, one line each. Rounds that aren't complete say only what is missing.
    "overview.read": action({
      part: "two-sides", who: "Those who may see comparisons", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "comparisons"),
      async run({ me, m, kit }, i) {
        const out = [];
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? ORDER BY rowid DESC", [i.project])) {
          const c = await records.collection(id), seats = await seatsOf(me, id); if (!c.kit.comparison || !reaches(m, c, seats)) continue;
          const all = c.released !== null || (releases(m, kit) && (await everyoneIn(id))), { collection } = await records.asCollection(id), who = await aboutWhom(c), base = { id, label: c.label, round: c.round ?? null, subject: await nameFor(c.project, who) ?? c.subject ?? c.label, who, groups: c.groups ?? [], released: c.released, version: c.version, release: releases(m, kit) };
          if (!all) { const r = compare(c.kit, collection), busy = seats.some(s => !s.sent); out.push({ ...base, status: "waiting", missing: r.excluded.map(x => x.perspective), urgent: !busy && (releases(m, kit)) && r.urgent.some(u => u.reasons.some(x => x.tier === urgentTier(c.kit))) }); continue; }
          const s = compareSeveral(c.kit, collection), lead = s.ranked[0] ?? null, first = compare(c.kit, collection); if (first.status !== "compared") { out.push({ ...base, status: "waiting", missing: first.excluded.map(x => x.perspective), urgent: false }); continue; }
          out.push({ ...base, status: "compared", observers: s.observers.length, review: s.ranked.some(x => x.reasons.some(y => y.tier === urgentTier(c.kit))), lead: lead && { id: lead.id, tier: lead.tier, urgent: lead.reasons.some(y => y.tier === urgentTier(c.kit)), gap: lead.gap, answers: lead.answers, critical: lead.item.critical === true, title: (lead.item.title as string | undefined) ?? lead.item.text }, coverage: first.coverage, requests: first.rows.reduce((n, r) => n + r.supportRequests.length, 0), points: Object.fromEntries(s.average.filter(a => { const now = kit.items?.find(q => q.id === a.id); return now && answeredHow(kit, now) === answeredHow(c.kit, a.item); }).map(a => [a.id, [a.own, a.average]])) });
        }
        return out;
      },
    }),
    // Observers next to each other. For those who run the reviews, never for the person who was rated.
    "between.read": action({
      part: "two-sides", who: "Those who may see comparisons", input: group({ "project!": words, include: list(words) }), check: (me, i) => may(me, i.project, "comparisons"),
      async run({ me, m, kit }, i) {
        const seen = [], names: Record<string, string> = {};
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? ORDER BY rowid", [i.project])) {
          const c = await records.collection(id); if (!c.kit.comparison || !kit.comparison || c.kit.comparison.direction.minus !== kit.comparison.direction.minus || !reaches(m, c, await seatsOf(me, id)) || !(c.released !== null || (releases(m, kit) && (await everyoneIn(id))))) continue;
          const { collection } = await records.asCollection(id), one = seenIn(c.kit, collection, { subject: await aboutWhom(c), ...(c.round === undefined ? {} : { round: c.round }) }), same = new Set((kit.items || []).filter(q => { const old = c.kit.items?.find(o => o.id === q.id); return old && answeredHow(c.kit, old) === answeredHow(kit, q); }).map(q => q.id));
          seen.push({ ...one, ratings: one.ratings.map(r => ({ ...r, points: Object.fromEntries(Object.entries(r.points).filter(([q]) => same.has(q))) })) });
          for (const r of one.ratings) names[r.who] ??= (await nameFor(i.project, r.who)) ?? "";
        }
        return { ...betweenObservers(kit, seen, i.include), names };
      },
    }),
    // One person over time. The person sees their own released rounds, and those responsible see the people they may see.
    "history.read": action({
      part: "two-sides", who: "The person themself after release, and those who may see history", input: group({ "project!": words, person: text }),
      async check(who, i) { const me = signedIn(who), m = await memberOf(me, i.project), kit = await records.template(i.project), others = can(m, kit, "history"), about = i.person ?? me.id; if (!(others || (about === me.id && can(m, kit, "own-history")))) throw new NotForYou(); if (others) twoSteps(me); return { me, m, kit, others, about }; },
      async run({ me, m, kit, others, about }, i) {
        const rounds: { c: Round; own: Answers; seen: Answers; one: boolean; points: Record<string, (number | null)[]>; label: string; date: string }[] = [];
        for (const { id } of await db.all<{ id: string }>("SELECT id FROM collections WHERE project = ? AND released IS NOT NULL ORDER BY rowid", [i.project])) {
          const c = await records.collection(id); if (!c.kit.comparison || (await aboutWhom(c)) !== about || !(about === me.id || (others && reaches(m, c, await seatsOf(me, id))))) continue;
          const { collection } = await records.asCollection(id), s = compareSeveral(c.kit, collection), own = (collection.submissions || []).find(x => x.perspective === c.kit.comparison!.direction.value), seen = (collection.submissions || []).find(x => x.perspective === c.kit.comparison!.direction.minus);
          rounds.push({ c, own: own?.answers ?? {}, seen: seen?.answers ?? {}, one: s.observers.length === 1, points: Object.fromEntries(s.average.filter(a => { const now = kit.items?.find(q => q.id === a.id); return now && answeredHow(kit, now) === answeredHow(c.kit, a.item); }).map(a => [a.id, [a.own, a.average]])), label: c.label, date: c.released!.slice(0, 10) });
        }
        const setting = (c: { scope?: string }) => (c.scope ? { scope: c.scope } : {});
        return { name: rounds.length || about === me.id ? await nameFor(i.project, about) : null, rounds: rounds.map(r => ({ id: r.c.id, label: r.label, round: r.c.round ?? null, date: r.date, version: r.c.version, points: r.points })),
          changes: rounds.slice(1).map((r, n) => { const b = rounds[n]!; return { from: b.label, to: r.label, own: changeBetween({ kit: b.c.kit, answers: b.own, setting: setting(b.c) }, { kit: r.c.kit, answers: r.own, setting: setting(r.c) }), seen: b.one && r.one ? changeBetween({ kit: b.c.kit, answers: b.seen, setting: setting(b.c) }, { kit: r.c.kit, answers: r.seen, setting: setting(r.c) }) : null }; }) };
      },
    }),
    // Every round of a scored project in one line: the official result, the weakest section, and what changed since the time before.
    "scores.list": action({
      part: "scores", who: "Anyone who may see team reports", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "team-reports"),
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
    "official.read": action({ part: "scores", who: "Anyone who may see team reports", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "team-reports"), async run({ c }) { if (c.stopped || c.kit.organization?.perspectives?.length) return null; const { kit, responses } = await records.asResponses([c.id]), o = officialOf(kit, responses); return o ? { role: o.role, date: o.date.slice(0, 10), stage: o.stage ?? null, version: kit.version, ...scoreOne(kit, o.answers, o.stage) } : null; } }),
    // Counts and averages, for questions without a score. Closed while a round is open, because each new form would show what one person said.
    "answers.read": action({ who: "Anyone who may see team reports", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "team-reports"), run: ({ c }) => answersIn(c) }),
    "report.list": action({
      who: "Anyone who may see results. It lists only what they may open", input: group({ "project!": words }), async check(who, i) { const me = signedIn(who), m = await memberOf(me, i.project), kit = await records.template(i.project); if (!can(m, kit, "comparisons") && !can(m, kit, "team-reports")) throw new NotForYou(); twoSteps(me); return { me, m, kit }; },
      async run({ me, m, kit }, i) { const out = []; for (const r of await records.reports(i.project)) { const c = await records.collection(r.collections[0]!); if (can(m, kit, r.kind === "comparison" ? "comparisons" : "team-reports") && reaches(m, c, await seatsOf(me, c.id))) out.push({ ...r, round: c.label }); } return out; },
    }),
    "teams.read": action({ part: "scores", who: "Anyone who may see team reports", input: group({ "collection!": words }), check: (me, i) => mayFor(me, i.collection, "team-reports"), run: ({ c }) => teamsOf(c) }),
    "totals.read": action({
      part: "totals", who: "Anyone who may see totals", input: group({ "project!": words }), check: (me, i) => may(me, i.project, "totals"),
      async run({ kit }, i) {
        const people = await newestTotals(i.project, kit);
        const b = totalsBy(people, [...new Set(people.flatMap(p => Object.keys(p.groups)))].sort(), groupMinimum(kit));
        // No more digits than the screen shows: one for points, none for a percentage. The exact number could tell more than the reader sees.
        const digits = kit.comparison ? 10 : 1, short = <T extends object>(t: T): T => ("average" in t ? { ...t, average: Math.round((t.average as number) * digits) / digits } : t);
        return { everyone: b.everyone && short(b.everyone), splits: b.splits.map(s => ({ ...s, groups: s.groups.map(short) })), leftOut: (await countedRounds(i.project, kit)).leftOut };
      },
    }),
    // A frozen report is worked out here, never taken from the person who asks.
    "report.freeze": action({ who: "Anyone who may see that result", note: "Froze a report", input: group({ "collection!": words, "kind!": oneOf("comparison", "team", "answers"), "title!": words }), check: (me, i) => mayFor(me, i.collection, i.kind === "comparison" ? "comparisons" : "team-reports"),
      async run(ready, i) { if (!ready.c.released) refuse("Release the results first."); if (i.kind !== "answers" && !on(ready.kit, i.kind === "comparison" ? "two-sides" : "scores")) refuse("This part of the project is switched off."); if (i.kind === "comparison" && !ready.c.kit.comparison) refuse("This project doesn't compare two sides."); return { report: await records.freezeReport({ project: ready.c.project, title: i.title, kind: i.kind, collections: [ready.c.id], result: await result(i.kind, i, ready) }) }; } }),
    // The words and rules a saved report was made with, so it still reads the same after the project changes.
    "report.kit": action({
      who: "Anyone who may see that result", input: group({ "report!": words }), async check(me, i) { signedIn(me); const r = await hush(records.readReport(i.report)); await mayFor(me, r.collections[0]!, r.kind === "comparison" ? "comparisons" : "team-reports"); return r; },
      async run(r) { const c = await records.collection(r.collections[0]!), kit = await records.template(c.project, r.versions[0]); return { kit: plainKit(kit) }; },
    }),
    "report.read": action({
      who: "Anyone who may see that result", input: group({ "report!": words }),
      async check(me, i) { signedIn(me); const r = await hush(records.readReport(i.report)); await mayFor(me, r.collections[0]!, r.kind === "comparison" ? "comparisons" : "team-reports"); return r; },
      run: async r => r,
    }),

    // ---------- Findings and actions about a collection ----------
    "coaching.read": action({
      who: "Both people after release, and those who may coach them", input: group({ "collection!": words }), check: coaching,
      async run({ c }) { const findings = (await records.notes(c.project, "finding")).filter(f => f.collection === c.id), actions = (await Promise.all(findings.map(f => records.notes(c.project, "action", f.id)))).flat(); return { findings, actions: await Promise.all(actions.map(async a => ({ ...a, history: await records.history(a.id), reviews: await records.notes(c.project, "review", a.id) }))) }; },
    }),
    "coaching.finding": action({ part: "coaching", who: "Those who may coach these people", input: group({ "collection!": words, "observation!": words, item: text, evidence: text, interpretation: text, limits: text, nextStep: text, "sources!": list(words) }), check: (me, i) => mayFor(me, i.collection, "coaching"), run: async ({ c }, i) => ({ finding: await records.addFinding({ ...(i as { observation: string; sources: string[] }), project: c.project }) }) }),
    "coaching.action": action({
      part: "coaching", who: "Both people after release, and those who may coach them", input: group({ "collection!": words, "finding!": words, "text!": words, owner: text, due: text, target: text, window: text, reviewer: text }), check: coaching,
      async run({ c }, { collection: _c, ...a }) { if (!(await records.notes(c.project, "finding")).some(f => f.id === a.finding && f.collection === c.id)) throw new NotForYou(); return { action: await records.addAction({ ...(a as { text: string; finding: string }), project: c.project, source: "own" }) }; },
    }),
  };

  // ---------- Helpers ----------
  const working = async (project: string) => (await db.all<{ base: string; body: string; revision: number; at: string; name: string | null }>("SELECT w.base, w.body, w.revision, w.at, p.name FROM workings w LEFT JOIN people p ON p.project = w.project AND p.id = w.account WHERE w.project = ?", [project]))[0];
  const nameFor = async (project: string, id: string) => (await db.all<{ name: string }>("SELECT name FROM people WHERE project = ? AND id = ?", [project, id]))[0]?.name ?? null;
  // Only the two sides that are compared, and only the questions the comparison shows.
  const sidesOnly = (kit: Template, list: NonNullable<Awaited<ReturnType<typeof records.asCollection>>["collection"]["submissions"]>, shown: Set<string>) => list.filter(s => s.perspective === kit.comparison!.direction.minus || s.perspective === kit.comparison!.direction.value).map(s => { const only = (o: unknown) => Object.fromEntries(Object.entries((o ?? {}) as object).filter(([q]) => shown.has(q))); return { ...s, answers: only(s.answers) as Answers, evidence: only(s.evidence), supportRequests: (s.supportRequests || []).filter(x => shown.has(x.item)) }; });
  const plainKit = ({ privacy, modules: _m, ...kit }: Template) => ({ ...kit, privacy: { minGroup: privacy?.minGroup, anonymous: privacy?.anonymous === true } });
  const withNames = async (id: string, collection: Awaited<ReturnType<typeof records.asCollection>>["collection"]) => { const { project } = await records.collection(id); return Promise.all((collection.submissions || []).filter(s => s.state !== "draft").map(async s => ({ ...s, name: await nameFor(project, String(s.who)) }))); };
  async function answersIn(c: { id: string; project: string; released: string | null }) {
    const { kit: own, responses } = await records.asResponses([c.id]); if (own.organization?.perspectives?.length) refuse("This project compares two sides. Look at the comparison instead.");
    const kit = await strictest(c, own); return { version: kit.version, sent: responses.length, closed: c.released !== null, facts: c.released ? answerFacts(kit, responses) : null };
  }
  const onlyAccount = (form: string): Statement[] => [{ sql: "UPDATE forms SET key = NULL, moving = NULL WHERE id = ?", values: [form] }, { sql: "UPDATE passes SET closed = 1 WHERE EXISTS (SELECT 1 FROM seats s WHERE s.form = ? AND s.collection = passes.collection AND s.perspective = passes.perspective AND s.account = passes.person)", values: [form] }];
  // Everybody who was asked has sent their form, and nobody is still writing.
  const everyoneIn = async (collection: string) => !(await db.all("SELECT 1 FROM seats s LEFT JOIN forms f ON f.id = s.form WHERE s.collection = ? AND (f.id IS NULL OR f.state = 'draft') UNION ALL SELECT 1 FROM forms WHERE collection = ? AND state = 'draft' LIMIT 1", [collection, collection])).length;
  // One side may choose which part everybody rates. That side has to choose, and the other waits for it.
  function mustChoose(c: Awaited<ReturnType<typeof records.collection>>, side: string, scope: string | undefined) {
    const chooser = c.kit.collection?.scopeSetBy;
    if (!chooser || c.scope || !c.kit.collection?.scopes?.length) return;
    if (chooser === side && !scope) refuse("Choose which part this is about first.");
  }
  async function passOf(key: string) {
    const [p] = await db.all<{ collection: string; perspective: string; person: string; began: string | null; asked: string | null; closed: number; name: string; form: string | null; state: string | null }>("SELECT x.*, p.name, s.form, f.state FROM passes x JOIN collections c ON c.id = x.collection JOIN people p ON p.project = c.project AND p.id = x.person LEFT JOIN seats s ON s.collection = x.collection AND s.perspective = x.perspective AND s.account = x.person LEFT JOIN forms f ON f.id = s.form WHERE x.key = ?", [await fingerprint(key)]);
    if (!p) throw new NotForYou();
    return p;
  }
  // Help goes with a form. The people who handle it see it once every side is in, so it never shows one side's view to the other early.
  async function requestsFor(me: Account, m: Member, project: string) {
    const rows = await db.all<{ id: string; collection: string; details: string; created: string; name: string | null }>("SELECT r.id, f.collection, r.details, r.created, p.name FROM requests r JOIN forms f ON f.id = r.form JOIN collections c ON c.id = f.collection LEFT JOIN people p ON p.project = c.project AND p.id = f.person WHERE c.project = ? AND f.state <> 'draft' ORDER BY r.rowid DESC", [project]), rounds = new Map<string, { c: Awaited<ReturnType<typeof records.collection>>; ready: boolean }>(), out = [];
    for (const r of rows) {
      if (!rounds.has(r.collection)) { const c = await records.collection(r.collection), ready = c.released !== null || (c.kit.comparison ? (await everyoneIn(c.id)) && (await comparisonOf(c.id)).status === "compared" : true); rounds.set(r.collection, { c, ready: ready && reaches(m, c, await seatsOf(me, c.id)) }); }
      const { c, ready } = rounds.get(r.collection)!, d = JSON.parse(r.details);
      if (ready) out.push({ id: r.id, round: c.label, from: r.name, made: r.created, question: c.kit.items?.find(q => q.id === d.item)?.text ?? d.item, ...d, history: await records.history(r.id) });
    }
    return out;
  }
  function welcomeOf(kit: Template, c: { label: string; subject?: string; scope?: string }, role: string | null, side: string | null) {
    const see = (kit.organization?.roles || []).filter(r => r.id !== role), who = (p: string) => see.filter(r => mayDo(kit, r.id, p)).map(r => r.label), questions = questionsFor(kit, { ...(c.scope ? { scope: c.scope } : {}), ...(side ? { perspective: side } : {}) });
    const words = questions.filter(q => q.type === "text").length, intro = kit.content?.find(x => x.type === "intro" || x.type === "welcome")?.text, chooses = side !== null && kit.collection?.scopeSetBy === side && !c.scope;
    return { project: kit.identity ? (kit.identity as { name?: string }).name ?? "" : "", purpose: (kit.identity as { purpose?: string } | undefined)?.purpose ?? "", intro: intro ?? null, disclaimer: (kit.identity as { disclaimer?: string } | undefined)?.disclaimer ?? "", round: c.label, subject: c.subject ?? null, sideLabel: kit.organization?.perspectives?.find(p => p.id === side)?.label ?? null, direction: (kit.organization?.perspectives?.find(p => p.id === side) as { direction?: string } | undefined)?.direction ?? null, roleLabel: kit.organization?.roles?.find(r => r.id === role)?.label ?? null,
      questions: questions.length, minutes: Math.max(1, Math.round((questions.length - words) * 0.35 + words * 1.5)), anonymous: kit.privacy?.anonymous === true, minGroup: groupMinimum(kit), named: side !== null || kit.organization?.roles?.find(r => r.id === role)?.givesName === true, releasedBy: side ? kit.organization?.roles?.find(r => r.id === kit.collection?.release?.by)?.label ?? null : null, seenBy: side ? who("comparisons") : who("team-reports"),
      stages: side ? [] : (kit.stages || []).map(s => ({ id: s.id, label: s.label ?? s.id })), scopes: chooses || (!side && !c.scope) ? kit.collection?.scopes ?? [] : [] };
  }
  // After a move, a person's old account stayed behind. Their place, seats and forms go to the account they have here.
  async function follow(project: string, email: string, account: string): Promise<void> {
    const [old] = await db.all<{ account: string }>("SELECT account FROM members WHERE project = ? AND email = ? AND account <> ?", [project, email, account]);
    if (!old || (await identity().known([old.account])).length) return;
    await db.batch([{ sql: "UPDATE members SET account = ? WHERE project = ? AND account = ?", values: [account, project, old.account] }, { sql: "DELETE FROM people WHERE project = ? AND id = ?", values: [project, old.account] }, ...takeOver(project, old.account, account), ...(await moveParts(project, old.account, account))]);
  }
  function named(project: string, id: string, name: string, email: string | null, role: string | null = null): Statement { return { sql: "INSERT INTO people (project, id, name, email, role) VALUES (?, ?, ?, ?, ?) ON CONFLICT (project, id) DO UPDATE SET name = excluded.name, email = excluded.email", values: [project, id, name, email, role] }; }
  function takeOver(project: string, old: string, account: string): Statement[] {
    return [{ sql: "UPDATE seats SET account = ? WHERE account = ? AND collection IN (SELECT id FROM collections WHERE project = ?)", values: [account, old, project] }, { sql: "UPDATE passes SET person = ?, closed = 1 WHERE person = ? AND collection IN (SELECT id FROM collections WHERE project = ?)", values: [account, old, project] }, // An owner holds the invitation, and could have opened it. So a draft is emptied, and a sent form still counts but can't be opened.
      { sql: "UPDATE forms SET person = ?, moved = CASE WHEN state = 'draft' THEN NULL ELSE 'yes' END, draft = '{\"answers\":{},\"notes\":{}}', revision = revision + 1, key = NULL, moving = NULL, moving_ends = NULL WHERE person = ? AND collection IN (SELECT id FROM collections WHERE project = ?)", values: [account, old, project] },
      // In the totals too, or one person would count as two.
      { sql: "UPDATE snapshots SET body = replace(body, ?, ?) WHERE project = ?", values: [`"who":${JSON.stringify(old)}`, `"who":${JSON.stringify(account)}`, project] }];
  }
  async function keeperOnly(who: Account | null): Promise<Account> { const me = signedIn(who); if (!(await db.all("SELECT 1 FROM keeper WHERE account = ?", [me.id])).length) throw new NotForYou(); twoSteps(me); return me; }
  function backupKey(): string { if (!settings.backupKey || settings.backupKey.length < 32) throw new NotConnected("A backup key of at least 32 letters"); return settings.backupKey; }
  async function opened(file: string) { const key = backupKey(); try { return await openBackup(file, key); } catch (e) { return refuse(e instanceof Error ? e.message : "PACT can't open this backup."); } }
  function codeFormat(input: unknown, kit: Template): CodeFormat {
    const f = input as CodeFormat, types = ["id", "attempt", "date", "role", "stage", "answers"], known = [...types, "text", "amount", "plan"], fields = Array.isArray(f?.fields) ? f.fields : [];
    const sound = typeof f?.prefix === "string" && /^[A-Z0-9]{2,12}$/.test(f.prefix) && fields.length <= 40 && fields.every(x => x && typeof x.key === "string" && typeof x.name === "string" && known.includes(x.type) && (x.type !== "text" || Number.isInteger(x.max)) && (x.type !== "amount" || (Array.isArray(x.units) && Array.isArray(x.sources))) && (x.type !== "plan" || Array.isArray(x.statuses))) && types.every(t => fields.some(x => x.type === t));
    if (!sound) refuse("PACT can't read this code format.");
    if (f.template?.id !== kit.id) refuse(`These results belong to "${f.template?.id}", not to this project's template, "${kit.id}".`);
    return f;
  }
  function logRow(account: string | null, project: string | null, what: string, about: string | null = null): Statement { return { sql: "INSERT INTO log (at, account, project, what, about) VALUES (?, ?, ?, ?, ?)", values: [time(), account, project, what, about] }; }
  async function newAccount({ email, name, password }: Input): Promise<string> {
    if (!name?.trim() || !password) refuse("Enter your name, and choose a password.");
    try { return await identity().create({ email, name, password }); } catch (e) { return refuse(e instanceof Error && e.message.startsWith("Choose a password") ? e.message : "This account couldn't be made. If you already have one, sign in first, then open the invitation again."); }
  }
  async function coaching(who: Account | null, i: Input) {
    const me = signedIn(who), c = await hush(records.collection(i.collection)), m = await memberOf(me, c.project), kit = await records.template(c.project), seats = await seatsOf(me, c.id);
    const others = can(m, kit, "coaching") && reaches(m, c, seats), own = tookPart(seats) && can(m, kit, "own-coaching") && c.released !== null;
    if (!others && !own) throw new NotForYou();
    if (others) twoSteps(me);
    return { c };
  }
  // What was shown before stays, until the new totals can follow without showing anyone. Every total ever shown is kept, because a reader may have kept them too.
  async function newestTotals(project: string, kit: Template, tries = 3): Promise<Kept[]> {
    const { rows, fits } = await countedRounds(project, kit), [kept] = await db.all<{ body: string }>("SELECT body FROM snapshots WHERE project = ?", [project]);
    const told = new Map<string, Kept>(), earlier: Kept[][] = (kept ? (JSON.parse(kept.body) as Kept[][]) : []).map(look => look.map(k => { told.set(k.key, { ...told.get(k.key), ...k }); return told.get(k.key)!; })), next = new Map<string, Kept>(), tried = new Map<string, Possible | null>();
    for (const { id } of rows) {
      const number = await oneNumber(id, tried);
      if (!number) continue;
      const { value, ...rest } = number;
      const c = await records.collection(id), who = await aboutWhom(c);
      next.set(who, { key: `${id} ${value}`, who, value, ...rest, groups: Object.fromEntries((c.groups || []).map(g => [g.by, g.name])) }); // only the newest round of each person
    }
    // Totals from before the questions or the scale changed would stand on another ruler. They still protect people, but they no longer show.
    const last = earlier.at(-1) || [], stays = last.every(k => fits.has(k.key.split(" ")[0]!)) ? last : [];
    // Totals from an older version of PACT don't say what each result could have been. The round they came from still does.
    for (const k of told.values()) if (!k.ends) { const again = await oneNumber(k.key.split(" ")[0]!, tried).catch(() => null); if (again) { const { value: _v, ...rest } = again; Object.assign(k, rest); } }
    for (const look of earlier) look.forEach((k, n) => { look[n] = told.get(k.key)!; });
    if (!mayFollow(earlier, [...next.values()], groupMinimum(kit))) return stays;
    // What each result could have been is kept once, so many looks stay small.
    const once = new Set<string>(), body = JSON.stringify([...earlier, [...next.values()]].map(look => look.map(k => { if (once.has(k.key)) { const { ends: _e, levels: _l, steps: _s, kind: _k, ...short } = k; return short; } once.add(k.key); return k; })));
    // If someone else's look moved the totals at the same moment, start over from theirs.
    try { await records.onlyIf("SELECT 1 WHERE COALESCE((SELECT body FROM snapshots WHERE project = ?), '') = ?", [project, kept?.body ?? ""], [{ sql: "INSERT INTO snapshots (project, taken, body) VALUES (?, ?, ?) ON CONFLICT (project) DO UPDATE SET taken = excluded.taken, body = excluded.body", values: [project, time().slice(0, 10), body] }]); }
    catch (e) { if (e instanceof Changed && tries > 1) return newestTotals(project, kit, tries - 1); throw e; }
    return [...next.values()];
  }
  // A number nobody used yet. After going back to an old version, the newest number may stand for something else, so the middle one goes up.
  async function nextFree(project: string, now: string, meaning: boolean): Promise<string> {
    const [a, b, c] = (await records.versions(project)).map(v => v.version.split(".").map(Number)).sort((x, y) => y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]!)[0]! as [number, number, number];
    return meaning || !now.startsWith(`${a}.${b}.`) ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
  }
  // The rounds that can be added together: those whose questions and rules still mean the same.
  async function countedRounds(project: string, kit: Template): Promise<{ rows: { id: string }[]; leftOut: boolean; fits: Set<string> }> {
    const every = await db.all<{ id: string; version: string; released: string | null }>("SELECT id, version, released FROM collections WHERE project = ? ORDER BY rowid", [project]), all = every.filter(r => r.released !== null), same = new Map<string, boolean>();
    for (const v of new Set(every.map(r => r.version))) same.set(v, v === kit.version || !whatChanged(await records.template(project, v), kit).some(c => c.kind === "meaning"));
    return { rows: all.filter(r => same.get(r.version)), leftOut: all.some(r => !same.get(r.version)), fits: new Set(every.filter(r => same.get(r.version)).map(r => r.id)) };
  }
  // With two sides, a round is about the person who gives their own view. Without, it is about its subject, or stands by itself.
  async function aboutWhom(c: Awaited<ReturnType<typeof records.collection>>): Promise<string> {
    const [own] = c.kit.comparison ? await db.all<{ person: string | null }>("SELECT person FROM forms WHERE collection = ? AND perspective = ? ORDER BY rowid LIMIT 1", [c.id, c.kit.comparison.direction.value]) : [];
    return own?.person ?? c.subject ?? c.id;
  }
  // One number for one collection: the official score, or the average rating by the side that is compared against.
  // With it comes what it could have been, so the privacy rule knows when a sum gives people away. "tried" remembers that for people with the same questions.
  async function oneNumber(id: string, tried: Map<string, Possible | null>): Promise<{ value: number; kind?: string; steps?: number[] } & Possible | null> {
    const c = await records.collection(id), mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    const range = (kit: Template, item: Item) => { const p = (scaleOf(kit, item)?.options || []).flatMap(o => (o.points === undefined ? [] : [o])).sort((a, b) => a.points! - b.points!); return [p[0]!, p.at(-1)!] as const; };
    // Every way to answer, when those are few. Otherwise an estimate, together with what other people with these questions got.
    const could = (kit: Template, setting: { scope?: string; stage?: string }, raters: number, estimate: () => [number, number], steps: () => number[]) => { const kind = JSON.stringify([c.version, setting, raters]); if (!tried.has(kind)) tried.set(kind, possibleResults(kit, setting, raters)); const all = tried.get(kind); return all?.levels ? all : { ...(all ?? { ends: estimate(), kind }), steps: [...new Set(steps().filter(n => n > 1e-9).map(n => Number(n.toFixed(12))))].sort((a, b) => b - a) }; };
    const gaps = (kit: Template, item: Item) => { const p = (scaleOf(kit, item)?.options || []).flatMap(o => (o.points === undefined ? [] : [o.points])).sort((a, b) => a - b); return p.slice(1).map((n, k) => n - p[k]!); };
    if (c.kit.comparison) {
      const { kit, collection } = await records.asCollection(id), several = compareSeveral(kit, collection), list = several.average.filter(a => a.average !== null);
      return list.length ? { value: mean(list.map(a => a.average!)), ...could(kit, collection.scope ? { scope: collection.scope } : {}, several.observers.length, () => [0, 1].map(e => mean(list.map(a => range(kit, a.item)[e]!.points!))) as [number, number], () => list.flatMap(a => gaps(kit, a.item).map(g => g / a.observers / list.length))) } : null;
    }
    const { kit, responses } = await records.asResponses([id]), o = officialOf(kit, responses), value = o ? scoreOne(kit, o.answers, o.stage).overall : null;
    if (!o || value === null) return null;
    // The same questions, all with the lowest choice, and all with the highest. A choice without points stays what it is.
    const items = (kit.items || []).filter(i => o.answers[i.id] !== undefined && o.answers[i.id] !== null).map(({ askWhen: _, ...i }) => i as Item), given = (i: Item) => scaleOf(kit, i)?.options.find(x => x.value === o.answers[i.id])?.points !== undefined;
    const at = (e: 0 | 1) => scoreOne({ ...kit, items }, { ...o.answers, ...Object.fromEntries(items.filter(given).map(i => [i.id, range(kit, i)[e]!.value])) }, o.stage).overall ?? value;
    return { value, ...could(kit, o.stage ? { stage: o.stage } : {}, 1, () => [at(0), at(1)], () => {
      // How far one answer moves the score, for each question.
      const base = Object.fromEntries(items.filter(given).map(i => [i.id, range(kit, i)[0]!.value])), top = (i: Item) => range(kit, i)[1]!.points! - range(kit, i)[0]!.points!, low = at(0);
      return items.filter(given).filter(top).flatMap(i => { const all = (scoreOne({ ...kit, items }, { ...o.answers, ...base, [i.id]: range(kit, i)[1]!.value }, o.stage).overall ?? low) - low; return gaps(kit, i).map(g => (all * g) / top(i)); });
    }) };
  }
  // The information a backup holds for parts that aren't here.
  async function homeless(inside: Awaited<ReturnType<typeof opened>>) { return (await partsWithoutPlace(db, inside)).map(w => ({ ...w, name: aboutOf(parts, w.part)?.name ?? w.part })); }
  // Lines of the parts that belong to a person go along to their new account. If they already have one there, the old line stays.
  async function moveParts(project: string, old: string, account: string): Promise<Statement[]> { return (await partTables(db)).flatMap(t => t.people.map(c => ({ sql: `UPDATE OR IGNORE ${t.name} SET ${c} = ? WHERE ${c} = ? AND project = ?`, values: [account, old, project] }))); }

  // ---------- The parts ----------
  const projectOf = async (i: Input, ready?: any): Promise<string | null> => {
    const said = ready?.c?.project ?? ready?.project ?? i.project; if (typeof said === "string" && said) return said;
    if (typeof i.collection === "string") return (await records.collection(i.collection)).project;
    const form = ready?.form ?? i.form; return typeof form === "string" ? (await records.collection((await records.form(form)).collection)).project : null;
  };
  const { ask, askAll } = askParts(() => open, () => parts, async i => { const p = await projectOf(i); return p ? records.template(p) : null; }, { "answers.facts": ({ round }: { round: Round }) => answersIn(round) }, patience);
  const sealing = async (id: string) => {
    if (!settings.secret) throw new NotConnected("A place for secrets");
    const bytes = new TextEncoder(), all = await crypto.subtle.importKey("raw", bytes.encode(settings.secret), "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: bytes.encode("pact-seal-1"), info: bytes.encode(id) }, all, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  };
  const toText = (b: Uint8Array) => btoa(Array.from(b, x => String.fromCharCode(x)).join("")), toBytes = (t: string) => Uint8Array.from(atob(t), c => c.charCodeAt(0)), bound = (purpose: string) => new TextEncoder().encode(purpose);
  const base = (id: string): Base => Object.freeze({
    id, address: settings.address ?? "", ownServer: settings.ownServer === true, db: Object.freeze({ all: db.all.bind(db), batch: db.batch.bind(db) }), records: Object.freeze({ ...records }),
    signedIn, may, mayFor, ownerFor, mayRelease, myForm, keeperOnly, twoSteps, whoIs: async (r: Request) => (await connectors.identity?.whoIs(r.headers)) ?? null,
    memberOf, can, on: async (project: string, part = id) => on(await hush(records.template(project)), part), partOn: (kit: Template, part = id) => on(kit, part), seatsOf, tookPart, reaches, releases,
    refuse, notForYou: (): never => { throw new NotForYou(); }, hush,
    nameFor, aboutWhom, everyoneIn, strictest, countedRounds, plainKit,
    now, time, newId, newKey, fingerprint,
    async seal(purpose: string, text: string) { const iv = crypto.getRandomValues(new Uint8Array(12)); return `1.${toText(iv)}.${toText(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bound(purpose) }, await sealing(id), new TextEncoder().encode(text))))}`; },
    async unseal(purpose: string, sealed: string) { const [v, iv, body] = sealed.split("."); if (v !== "1" || !iv || !body) throw new Error("This wasn't sealed here."); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBytes(iv), additionalData: bound(purpose) }, await sealing(id), toBytes(body))); },
    note: async (me: Account | null, project: string | null, what: string, about?: string) => { await db.batch([logRow(me?.id ?? null, project, what, about ?? null)]); },
    act: (me: Account | null, name: string, input: Input = {}) => doAs(name, me, input) as Promise<any>,
    apps: async (how: AppsHow) => { const i = identity(); if (!i.apps) throw new NotConnected("Sign-in for apps"); return i.apps(how); },
    ask, askAll,
  });
  ({ parts, broken, open } = await openParts(settings.files ?? allParts, db, base, Object.keys(actions), patience));
  const ofParts = new Map(open.flatMap(p => Object.entries(p.actions).map(([name, a]) => [name, { a, part: p.id }] as const))), told = new Map<string, number>();
  // One line in the project's log, at most once an hour for each part, and nothing about what was inside.
  const tellOwner = async (part: string, project: string | null) => { const key = `${part} ${project}`, at = now().getTime(); if (at - (told.get(key) ?? -Infinity) < 36e5) return; told.set(key, at); try { await db.batch([logRow(null, project, `A part didn't work: ${parts[part]?.name ?? part}`)]); } catch { /* the log is no reason to fail */ } };
  const switchedOff = (id: string) => refuse(`"${parts[id]?.name ?? id}" is switched off in this project, or the project doesn't have what it needs.`);
  async function runPart(name: string, { a, part }: { a: Action; part: string }, me: Account | null, i: Input): Promise<unknown> {
    let project: string | null = null;
    try {
      const limit = limitOf(patience, a.limit), ready = await guarded(part, `${name}, checking`, limit, () => a.check(me, i));
      project = a.copy ? null : await projectOf(i, ready);
      if (!a.copy) { if (!project) { console.error(`Part "${part}": ${name} doesn't say which project it is about.`); throw new PartBroken(); } if (!a.evenOff && !on(await records.template(project), part)) switchedOff(part); }
      const out = await guarded(part, name, limit, async () => { const said = (await a.run(ready, i, me)) ?? { done: true }; if (JSON.stringify(said) === undefined) throw new Error("The answer can't be sent."); return said; });
      if (a.note) await db.batch([logRow(me?.id ?? null, project, a.note, aboutWhat(i))]);
      return out;
    } catch (e) { if (e instanceof PartBroken) await tellOwner(part, project ?? (typeof i.project === "string" && (await db.all("SELECT 1 FROM projects WHERE id = ?", [i.project])).length ? i.project : null)); throw e; }
  }
  const aboutWhat = (i: Input) => [i.collection, i.perspective, i.account, i.email].filter(x => typeof x === "string" && x).join(" ") || null;

  async function doAs(name: string, me: Account | null, input: unknown): Promise<unknown> {
    const own = Object.hasOwn(actions, name) ? (actions as unknown as Record<string, Old>)[name] : undefined, theirs = own ? undefined : ofParts.get(name), a = own ?? theirs?.a;
    if (!a) { if (broken.some(b => name.startsWith(`${b.id}.`))) throw new PartBroken(); throw new NotForYou(); }
    const wrong = checkShape(input, a.input), problems = [...wrong.unknown, ...wrong.broken];
    if (problems.length) throw new Refused(problems);
    const i = input as Input; if (theirs) return runPart(name, theirs, me, i);
    const ready = await a.check(me, i);
    if (own!.part) { const project = i.project ?? ready.c?.project ?? (await records.collection((await records.form(ready.form)).collection)).project; if (!on(await records.template(project), own!.part)) switchedOff(own!.part); }
    const out = (await a.run(ready, i, me)) ?? { done: true };
    if (a.note) await db.batch([logRow(me?.id ?? null, name === "project.erase" ? null : i.project ?? (out as Input).project ?? (i.collection ? (await records.collection(i.collection)).project : null), a.note, [i.collection, i.perspective, i.account, i.email].filter(Boolean).join(" ") || null)]);
    return out;
  }

  return {
    actions: { ...(actions as unknown as Record<string, Action>), ...Object.fromEntries([...ofParts].map(([name, { a }]) => [name, a])) } as Record<string, Action>,
    parts, broken, doors: open.flatMap(p => p.doors.map(d => ({ part: p.id, ...d }))), patience,
    do: doAs,
  };
}
const whoSees = (t: Partial<Template> | null | undefined) => [t?.privacy, t?.organization, t?.collection?.release, t?.comparison, t?.reports, t?.modules, (t?.rules || []).filter?.(r => r.kind === "select"), t?.collection?.invitation, t?.collection?.severalObservers, t?.collection?.sequence, t?.collection?.blindUntilRelease, (t?.items || []).filter?.(i => i?.perspectives || i?.shared !== undefined).map(i => [i.id, i.perspectives, i.shared])];
const asRecord = (v: unknown): Record<string, unknown> => { if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>; throw new Refused([{ at: "answers", message: "The answers must be a group, one for each question." }]); };
const asWords = (v: unknown): Record<string, string> => { const r = v === undefined ? {} : asRecord(v); if (Object.values(r).some(x => typeof x !== "string")) throw new Refused([{ at: "notes", message: "Each note must be words." }]); return r as Record<string, string>; };
export type Pact = Awaited<ReturnType<typeof openPact>>;

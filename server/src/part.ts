// What a part may use on the server, and what it gives back (docs/v3/PARTS.md). A part imports only this file and engine/src.
import { Shapes } from "../../engine/src/index.ts";
import type { Shape, Template } from "../../engine/src/index.ts";
import type { BrokenPart, Files } from "../../engine/src/load.ts";
import type { Account, Apps, AppsHow, Database } from "./ports.ts";
import type { Changed, openRecords, Refused } from "./records.ts";

export type { PartAbout } from "../../engine/src/index.ts";
export type { Account, AppIn, Apps, AppsHow, Database, Statement } from "./ports.ts";
export { Changed, Refused } from "./records.ts";
export { NotConnected } from "./ports.ts";

export class NotSignedIn extends Error { constructor() { super("Please sign in first."); this.name = "NotSignedIn"; } }
// One sentence for "it isn't there" and "you may not see it", so nobody can find out what exists.
export class NotForYou extends Error { constructor() { super("PACT can't find this, or you may not open it."); this.name = "NotForYou"; } }
export class NeedsTwoSteps extends Error { constructor() { super("This needs two-step sign-in. Turn it on for your account first."); this.name = "NeedsTwoSteps"; } }
export class PartBroken extends Error { constructor(slow = false) { super(slow ? "This part took too long to answer. Try again in a moment. Everything else is fine." : "This part isn't working right now. Everything else is fine."); this.name = "PartBroken"; } }

export type Input = Record<string, any>;
export interface Action<Ready = any> {
  who: string; // in plain words, who may do this
  input: Shape; // anything else in the request is refused
  check(me: Account | null, input: Input): Promise<Ready>; // stops with an error when this person may not. What it gives goes to "run".
  run(ready: Ready, input: Input, me: Account | null): Promise<unknown>;
  note?: string; // a line in the project's log, for every action that changes something
  copy?: boolean; // about the whole copy instead of one project. Then "check" asks for base.keeperOnly, or something as strict.
  evenOff?: boolean; // still answers after the owner switched the part off, for reading what was saved before
  limit?: number; // seconds it may take, up to 90. Without it, 20.
}
export const formInput = { form: Shapes.text, key: Shapes.text }; // for an action about a person's own form, with base.myForm
export const action = <Ready>(a: Action<Ready>): Action<Ready> => a;

// A page, or an address, that isn't one of PACT's own screens. The part checks by itself who is asking.
export interface Door { method: "GET" | "POST" | "DELETE" | "OPTIONS"; path: string; open(request: Request): Promise<Response> | Response; limit?: number } // path: "/<id>", "/<id>/..." or "/.well-known/...". A "*" at the end stands for the rest.
export interface Tables { steps: string[][]; own: Record<string, { people?: string[]; leaveOut?: string[] }> }
export type Give = (input: any) => unknown;
export interface Kept { evenOff: true; give: Give } // still answers after the owner switched the part off, for what was saved before
export interface PartOpened { actions?: Record<string, Action>; gives?: Record<string, Give | Kept>; doors?: Door[] }
export interface PartServer { tables?: Tables; open(base: Base): PartOpened | Promise<PartOpened> }
export interface PartFiles { about: Files; server: Files }

export interface Member { owner: boolean; role: string | null; allowed: string[]; reach: "all" | { by: string; name: string }[] }
export type Seat = { perspective: string; form: string | null; sent: number };
export type Records = ReturnType<typeof openRecords>;
export type Round = Awaited<ReturnType<Records["collection"]>>;
export interface Ready { me: Account; m: Member; kit: Template }

export interface Wait { seconds?: number; late?(part: string): void }
// Everything these give is a copy of the part's own that can't be changed. Only the lines from "db" are yours to change.
export interface Base {
  id: string; // the part's own id
  address: string; // where this copy lives, for a link back to PACT
  ownServer: boolean; // this copy runs on the client's own machine, so it may reach that network. False until the person who runs the program says so.
  db: Database; records: Records;

  // Who is asking, and what they may do. Each of these stops with an error when the answer is no.
  signedIn(who: Account | null): Account;
  may(who: Account | null, project: string, permission: string): Promise<Ready>;
  mayFor(who: Account | null, collection: string, permission: string): Promise<Ready & { c: Round; seats: Seat[] }>; // about other people, in one round
  ownerFor(who: Account | null, collection: string): Promise<Ready & { c: Round; seats: Seat[] }>;
  mayRelease(who: Account | null, collection: string): Promise<Ready & { c: Round }>;
  myForm(who: Account | null, input: Input): Promise<{ form: string; person: Account | null }>; // only the person whose form it is, by account or by key
  keeperOnly(who: Account | null): Promise<Account>; // the person this copy belongs to
  twoSteps(me: Account): void;
  whoIs(request: Request): Promise<Account | null>; // for a door. Never let a door change something for somebody only because their browser is signed in.
  // The same questions, answered with yes or no.
  memberOf(me: Account, project: string): Promise<Member>; // stops when this person isn't in the project
  can(m: Member, kit: Template, permission: string): boolean;
  on(project: string, part?: string): Promise<boolean>; // is this part, or another one, working and switched on in this project?
  partOn(kit: Template, part?: string): boolean;
  keepers(project: string): Promise<{ part: string; here: boolean }[]>; // the parts that saved something of this project in tables of their own, also when they are broken now. here: false when the folder was taken out
  seatsOf(me: Account, collection: string): Promise<Seat[]>;
  tookPart(seats: Seat[]): boolean;
  reaches(m: Member, round: { groups?: { by: string; name: string }[] }, seats: Seat[]): boolean;
  releases(m: Member, kit: Template): boolean;

  // Stopping, in plain words.
  refuse(message: string): never;
  notForYou(): never;
  hush<T>(work: Promise<T>): Promise<T>; // turns "it isn't there" into "not for you"

  // People, rounds and privacy.
  nameFor(project: string, person: string): Promise<string | null>;
  aboutWhom(round: Round): Promise<string>; // the person a round is about, or its subject
  everyoneIn(collection: string): Promise<boolean>; // everybody who was asked has sent their form
  strictest(round: { project: string }, kit: Template): Promise<Template>; // with the smallest group that both the round and the project ask for
  nextFree(project: string, now: string, meaning: boolean): Promise<string>; // a version number nobody used yet, before records.publishVersion
  plainKit(kit: Template): Template; // a project file without the rules about who sees what

  // Small tools.
  now(): Date; time(): string; newId(): string; newKey(): string; fingerprint(key: string): Promise<string>;
  seal(purpose: string, text: string): Promise<string>; unseal(purpose: string, sealed: string): Promise<string>; // for secrets. Only this part of this copy can open them, and only for the same purpose.
  note(me: Account | null, project: string | null, what: string, about?: string): Promise<void>; // a line in the log. Never put an answer in it.

  // Does for this person what the screens do, with the same checks, limits and log line. It stops with an error when the person may not.
  // Only for a person who asked for it themself just now: they pressed something, or an app they said yes to did, and that yes was looked up for this very request. Never for work in the background.
  act<T = any>(me: Account | null, name: string, input?: Input): Promise<T>;
  // Programs outside PACT that a person lets in. Only for a part that brings the doors for it. Starts the first time it is asked for.
  apps(how: AppsHow): Promise<Apps>;

  // Other parts. "null" when nobody can answer. With "project" or "collection" in the input, a part that is off there isn't asked.
  // An answer gets 3 seconds, or the "seconds" that are asked for. "late" hears the name of a part whose answer didn't come in time. Then say on the screen that something is missing, and offer to try again. Never show a smaller number without a word.
  ask<T = any>(name: string, input?: Input, wait?: Wait): Promise<T | null>;
  askAll<T = any>(name: string, input?: Input, wait?: Wait): Promise<T[]>;
}

// For "gives" of a part with tables in which nobody types the name of a person. Without this answer, PACT can't know that, and then no text goes to an AI while names are off.
export const noNames = (part: string): NonNullable<PartOpened["gives"]> => ({ "names.known": { evenOff: true, give: async () => ({ part, names: [] }) } });

// ---------- Who counts, and who may see ratings ----------
// After a restore, or when somebody is taken out, a line may stay with no rights at all. That line is nobody.
export const hasRights = (m: Pick<Member, "owner" | "role">): boolean => m.owner || m.role !== null;
export const WITH_RIGHTS = "(m.owner = 1 OR m.role IS NOT NULL)"; // the same, for a question to the database about "members m"
// May this person open the ratings of a round with two sides? The one rule for every place that shows a rating, a level or a gap of one person.
// "others": of the people they are responsible for. "own": of their own round, once the results are out.
export async function ratingsFor(base: Base, me: Account, c: Round): Promise<"others" | "own" | null> {
  const m = await base.memberOf(me, c.project), kit = await base.records.template(c.project), seats = await base.seatsOf(me, c.id);
  if (!c.kit.comparison || !hasRights(m)) return null;
  if (base.can(m, kit, "comparisons") && base.reaches(m, c, seats)) return "others";
  return base.tookPart(seats) && base.can(m, kit, "own-comparison") && c.released !== null ? "own" : null;
}

// ---------- Tables ----------
export const tableStart = (id: string) => `${id.replaceAll("-", "_")}_`;
// Triggers are only made here. The base knows these texts, and refuses a part with any other trigger.
export const MADE_HERE = new Set<string>();
const made = (list: string[]): string[] => { list.forEach(x => MADE_HERE.add(x)); return list; };
// For a table that only grows: these columns can't be changed, and a line only goes when its whole project is erased.
// Leave out the columns that hold a person's id, because those must follow a person to a new account.
export const onlyGrows = (table: string, columns: string[]): string[] => made([
  `CREATE TRIGGER ${table}_no_update BEFORE UPDATE OF ${columns.join(", ")} ON ${table} BEGIN SELECT RAISE(ABORT, '${table} can not be changed'); END`,
  `CREATE TRIGGER ${table}_no_delete BEFORE DELETE ON ${table} WHEN NOT EXISTS (SELECT 1 FROM erasing) BEGIN SELECT RAISE(ABORT, '${table} can not be changed'); END`]);
// The same for one column, such as one that a later step added.
export const stays = (table: string, column: string): string[] => made([`CREATE TRIGGER ${table}_${column}_stays BEFORE UPDATE OF ${column} ON ${table} BEGIN SELECT RAISE(ABORT, '${table} can not be changed'); END`]);
export type { BrokenPart, Changed as ChangedError, Refused as RefusedError };

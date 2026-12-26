// The connectors. Everything special to one host sits behind one of these, so the rest of PACT never names a host.

export type Value = string | number | null;
export interface Statement { sql: string; values?: Value[] }
export interface Database {
  all<Row>(sql: string, values?: Value[]): Promise<Row[]>;
  // All of them happen, or none do. Gives back how many rows each one changed.
  batch(statements: Statement[]): Promise<number[]>;
}
// Who is asking? The sign-in library answers this one question (D39). PACT decides what they may see.
export interface Account { id: string; email: string; name: string; twoStep: boolean } // twoStep: this account can only sign in with two steps
export interface Identity {
  whoIs(headers: Headers): Promise<Account | null>;
  // The library's own pages: signing in and out, two-step, changing a password. Anything else is refused.
  handle(request: Request): Promise<Response>;
  // Only PACT's own code calls this, after it has checked an invitation. Nobody can sign up by themselves.
  create(person: { email: string; name: string; password: string }): Promise<string>;
  known(accounts: string[]): Promise<string[]>; // which of these accounts exist here
  apps?(how: AppsHow): Promise<Apps>; // starts only when a part asks for it. Without that, no app can ask for anything.
}
// Another program that a person lets in, to read for them. The sign-in library does the work. The part that wants it brings the addresses.
export interface AppsHow {
  at: string; // the address the app reads from, such as "/ai/mcp"
  scope: string; // the one thing an app may ask for
  doors: { authorize: string; token: string; register: string; revoke: string }; // where the part lets each request in
  page: string; // where a person says yes or no. The signed question comes after it.
  describedAt: string[]; // hosts that may describe an app at an address of their own, instead of registering it
  fetch?: typeof fetch; // for tests
}
export interface AppIn { app: string; name: string; addresses: string[]; returnsTo: string[]; proven: boolean } // addresses: where it may send a person back to, whole. returnsTo: the same, short, for a person to read. proven: the host itself says this is its app. A name by itself proves nothing.
export interface Apps {
  handle(step: "about" | "address" | "register" | "authorize" | "token" | "revoke", request: Request): Promise<Response>;
  look(app: string): Promise<AppIn | null>;
  // Yes or no, from a signed-in person with two-step sign-in, with a fresh code from their phone. Gives the address to send the browser to.
  answer(request: Request, say: { question: string; yes: boolean; code: string }): Promise<{ go: string } | { problem: "code" | "too many" | "old" }>;
  // Looks up the yes on every call. So taking it back works at once, and so does switching two-step off.
  enter(request: Request, work: (who: { account: Account; app: string }) => Promise<Response>): Promise<Response>;
  list(account?: string): Promise<(AppIn & { account: string; person: string; since: string })[]>;
  cutOff(app: string, account?: string): Promise<void>; // without an account: for everybody
}
export interface Files { put(id: string, body: Uint8Array, type: string): Promise<void>; get(id: string): Promise<{ body: Uint8Array; type: string } | null>; remove(id: string): Promise<void> }
export interface Schedule { at(when: string, job: string, details: Record<string, string>): Promise<void> }
export interface Assistant { ask(request: { purpose: string; facts: unknown }): Promise<{ text: string; sources: string[] }> }
export interface Connectors { database: Database; identity?: Identity; files?: Files; schedule?: Schedule; assistant?: Assistant }

export class NotConnected extends Error { constructor(what: string) { super(`${what} isn't connected in this copy of PACT. Everything else keeps working.`); this.name = "NotConnected"; } }
export function need<K extends keyof Connectors>(connectors: Connectors, name: K, what: string): NonNullable<Connectors[K]> {
  const found = connectors[name];
  if (!found) throw new NotConnected(what);
  return found as NonNullable<Connectors[K]>;
}

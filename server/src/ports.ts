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

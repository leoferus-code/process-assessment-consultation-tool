// The door. The same on every host: a request comes in, an answer goes out. It works with web standards only.
import { NeedsTwoSteps, NotForYou, NotSignedIn, openPact, PartBroken } from "./actions.ts";
import type { LibraryEntry } from "./actions.ts";
import { builtIn, pageFor } from "./pages.ts";
import type { Pages } from "./pages.ts";
import { NotConnected } from "./ports.ts";
import type { Connectors } from "./ports.ts";
import type { PartFiles } from "./part.ts";
import { limitOf } from "./parts.ts";
import type { Inside } from "../../engine/src/load.ts";
import type { Patience } from "./parts.ts";
import { Changed, Refused } from "./records.ts";

const LARGEST = 1_000_000, LARGEST_BACKUP = 25_000_000;
const HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; frame-ancestors 'none'" };
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS });

export const webTools = {
  now: () => new Date(), newId: () => crypto.randomUUID(),
  newKey: () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join(""),
  fingerprint: async (key: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)))].map(b => b.toString(16).padStart(2, "0")).join(""),
};

export interface DoorSettings { connectors: Connectors; address: string; setupKey: string; backupKey?: string; library?: LibraryEntry[]; modified?: boolean; pages?: Pages; tools?: typeof webTools; secret?: string; ownServer?: boolean; files?: PartFiles; patience?: Patience; inside?: Inside } // secret: closes what the parts keep secret. files: the parts of this copy.
export async function openDoor({ connectors, address, setupKey, tools = webTools, pages = builtIn, ...more }: DoorSettings) {
  const pact = await openPact({ ...tools, ...more, connectors, setupKey, address }), fits = (door: string, path: string) => (door.endsWith("*") ? path.startsWith(door.slice(0, -1)) : door === path);
  // An address that belongs to a part, such as a calendar link. The part checks who is asking. It can't sign anybody in, and its answer is never kept by a browser unless it says so.
  async function throughDoor(request: Request, path: string): Promise<Response | null> {
    const here = pact.doors.filter(d => fits(d.path, path)), method = request.method === "HEAD" ? "GET" : request.method, d = here.filter(d => d.method === method).sort((a, b) => b.path.length - a.path.length)[0];
    if (!d) return here.length ? answer({ error: "PACT doesn't take this kind of request here." }, 405) : null;
    if (Number(request.headers.get("content-length") ?? 0) > LARGEST) return answer({ error: "This is too large." }, 413);
    const body = request.body ? new Uint8Array(await request.arrayBuffer()) : null; if (body && body.length > LARGEST) return answer({ error: "This is too large." }, 413);
    // The whole answer is read here, inside the time limit. So an answer that never ends stops too.
    let stopped = false, stop = () => {}; const out = await pact.guard(d.part, `${d.method} ${d.path}`, limitOf(pact.patience, d.limit), async () => {
      const r = await d.open(body?.length ? new Request(request.url, { method: request.method, headers: request.headers, body }) : request); if (!(r instanceof Response) || r.status < 200) throw new Error("A door must give a Response.");
      const list: Uint8Array[] = []; let size = 0;
      const reader = r.body?.getReader(); stop = () => { reader?.cancel().catch(() => {}); }; if (stopped) stop();
      while (reader && !stopped) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > LARGEST_BACKUP) throw new Error("The answer is too large."); list.push(value); }
      const all = new Uint8Array(size); let at = 0; for (const x of list) { all.set(x, at); at += x.length; }
      return new Response(r.body ? all : null, { status: r.status, statusText: r.statusText, headers: r.headers });
    }).catch(e => { stopped = true; stop(); throw e; });
    for (const k of ["set-cookie", "clear-site-data", "service-worker-allowed"]) out.headers.delete(k); for (const [k, v] of Object.entries(HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
    return out;
  }
  return Object.assign(async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    try {
      if (request.method === "GET" || request.method === "HEAD") { const page = pageFor(pages, url.pathname, address.startsWith("https://")); if (page) return page; }
      const through = url.pathname.startsWith("/api/") ? null : await throughDoor(request, url.pathname); if (through) return through;
      if (!url.pathname.startsWith("/api/")) return answer({ error: "PACT doesn't have this page." }, 404);
      // Only PACT's own pages may ask. Another site can't make a signed-in person's browser do anything.
      if (request.method !== "POST" || request.headers.get("origin") !== address || !request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "PACT only takes requests from its own pages." }, 403);
      const most = url.pathname.startsWith("/api/backup/") || url.pathname.startsWith("/api/backup.") ? LARGEST_BACKUP : LARGEST;
      if (Number(request.headers.get("content-length") ?? 0) > most) return answer({ error: "This is too large." }, 413);
      if (url.pathname.startsWith("/api/auth/")) { if (!connectors.identity) throw new NotConnected("Sign-in"); const r = await connectors.identity.handle(request), out = new Response(r.body, r); for (const [k, v] of Object.entries(HEADERS)) out.headers.set(k, v); return out; }
      const body = await request.text();
      if (body.length > most) return answer({ error: "This is too large." }, 413);
      let input: unknown;
      try { input = JSON.parse(body || "{}"); } catch { return answer({ error: "PACT couldn't read this request." }, 400); }
      const me = (await connectors.identity?.whoIs(request.headers)) ?? null;
      return answer(await pact.do(url.pathname.slice("/api/".length).replaceAll("/", "."), me, input));
    } catch (e) {
      if (e instanceof RangeError) return answer({ error: "This has settings inside settings, too deep to read." }, 422);
      if (e instanceof Refused) return answer({ error: e.message, problems: e.problems }, 422);
      if (e instanceof NotSignedIn) return answer({ error: e.message }, 401);
      if (e instanceof NeedsTwoSteps) return answer({ error: e.message, twoStep: true }, 403);
      if (e instanceof NotForYou) return answer({ error: e.message }, 404);
      if (e instanceof Changed) return answer({ error: e.message }, 409);
      if (e instanceof NotConnected || e instanceof PartBroken) return answer({ error: e.message }, 503);
      console.error(e instanceof Error ? e.stack : e); // for the person who runs the copy. The caller learns nothing about the inside.
      return answer({ error: "Something went wrong in PACT. Nothing was lost. Please try again." }, 500);
    }
  }, { fault: pact.fault });
}

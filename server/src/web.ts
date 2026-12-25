// The door. The same on every host: a request comes in, an answer goes out. It works with web standards only.
import { NeedsTwoSteps, NotForYou, NotSignedIn, openPact } from "./actions.ts";
import type { LibraryEntry } from "./actions.ts";
import { builtIn, pageFor } from "./pages.ts";
import type { Pages } from "./pages.ts";
import { NotConnected } from "./ports.ts";
import type { Connectors } from "./ports.ts";
import { Changed, Refused } from "./records.ts";

const LARGEST = 1_000_000, LARGEST_BACKUP = 25_000_000;
const HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; frame-ancestors 'none'" };
const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS });

export const webTools = {
  now: () => new Date(), newId: () => crypto.randomUUID(),
  newKey: () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join(""),
  fingerprint: async (key: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)))].map(b => b.toString(16).padStart(2, "0")).join(""),
};

export interface DoorSettings { connectors: Connectors; address: string; setupKey: string; backupKey?: string; library?: LibraryEntry[]; modified?: boolean; pages?: Pages; tools?: typeof webTools }
export function openDoor({ connectors, address, setupKey, tools = webTools, pages = builtIn, ...more }: DoorSettings) {
  const pact = openPact({ ...tools, ...more, connectors, setupKey });
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    try {
      if (request.method === "GET" || request.method === "HEAD") { const page = pageFor(pages, url.pathname, address.startsWith("https://")); if (page) return page; }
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
      if (e instanceof NotConnected) return answer({ error: e.message }, 503);
      console.error(e instanceof Error ? e.stack : e); // for the person who runs the copy. The caller learns nothing about the inside.
      return answer({ error: "Something went wrong in PACT. Nothing was lost. Please try again." }, 500);
    }
  };
}

// PACT on Cloudflare Workers. Everything special to Cloudflare is in this file and database-d1.ts.
import type { Template } from "../../engine/src/index.ts";
import { d1Database } from "./database-d1.ts";
import type { D1 } from "./database-d1.ts";
import { signIn } from "./sign-in.ts";
import { prepare } from "./tables.ts";
import { openDoor } from "./web.ts";

interface Env { DB: D1; PACT_ADDRESS: string; PACT_SECRET: string; PACT_SETUP_KEY?: string; PACT_BACKUP_KEY?: string }
// The step that makes a copy puts its templates here (tools/make-copy.mjs).
declare const PACT_LIBRARY: { name: string; template: Template }[] | undefined;
let door: Promise<(request: Request) => Promise<Response>> | null = null;

async function open(env: Env) {
  const database = d1Database(env.DB);
  await prepare(database);
  // Cloudflare writes this header itself, over anything the caller sent.
  const identity = await signIn({ raw: env.DB, secret: env.PACT_SECRET, address: env.PACT_ADDRESS, callerHeader: "cf-connecting-ip" });
  return openDoor({ connectors: { database, identity }, address: env.PACT_ADDRESS, setupKey: env.PACT_SETUP_KEY ?? "", ...(env.PACT_BACKUP_KEY ? { backupKey: env.PACT_BACKUP_KEY } : {}), library: typeof PACT_LIBRARY === "undefined" ? [] : PACT_LIBRARY });
}
// Cloudflare starts several copies of the program at once. On a new or updated site they all prepare the database, and only one can be first.
// The others fail on what the first one just made. So they wait a moment and look again: every step that is already there is skipped.
async function openPatiently(env: Env) {
  for (let turn = 1; ; turn++) try { return await open(env); } catch (e) { if (turn === 6) throw e; await new Promise(r => setTimeout(r, turn * 100 + Math.random() * 100)); }
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      door ??= openPatiently(env).catch(e => { door = null; throw e; });
      return await (await door)(request);
    } catch (e) {
      console.error(e instanceof Error ? e.stack : e); // for the person who runs the copy
      return Response.json({ error: "PACT can't start right now. Nothing was lost. Please try again in a minute." }, { status: 503, headers: { "cache-control": "no-store", "retry-after": "60" } });
    }
  },
};

// PACT on Cloudflare Workers. Everything special to Cloudflare is in this file and database-d1.ts.
import { d1Database } from "./database-d1.ts";
import type { D1 } from "./database-d1.ts";
import { signIn } from "./sign-in.ts";
import { prepare } from "./tables.ts";
import { openDoor } from "./web.ts";

interface Env { DB: D1; PACT_ADDRESS: string; PACT_SECRET: string; PACT_SETUP_KEY?: string }
let door: Promise<(request: Request) => Promise<Response>> | null = null;

async function open(env: Env) {
  const database = d1Database(env.DB);
  await prepare(database);
  // Cloudflare writes this header itself, over anything the caller sent.
  const identity = await signIn({ raw: env.DB, secret: env.PACT_SECRET, address: env.PACT_ADDRESS, callerHeader: "cf-connecting-ip" });
  return openDoor({ connectors: { database, identity }, address: env.PACT_ADDRESS, setupKey: env.PACT_SETUP_KEY ?? "" });
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    door ??= open(env).catch(e => { door = null; throw e; });
    return (await door)(request);
  },
};

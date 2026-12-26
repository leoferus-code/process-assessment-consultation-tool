// Runs one test of the list inside Cloudflare's runtime. Used only by cloudflare.test.ts.
import { d1Database } from "../../../server/src/database-d1.ts";
import type { D1 } from "../../../server/src/database-d1.ts";
import { PartGone } from "../../../server/tests/needs.ts";
import { cases } from "./cases.ts";

export default {
  async fetch(request: Request, env: Record<string, D1>): Promise<Response> {
    const at = new URL(request.url).searchParams, n = Number(at.get("n")), url = at.get("ai")!, db = env[`DB${n}`]!;
    try { await Object.values(cases)[n]!(d1Database(db), db, { url, set: async m => { await fetch(`${url}/-/mode`, { method: "POST", body: JSON.stringify(m) }); }, seen: async () => (await fetch(`${url}/-/seen`)).json() }); return new Response("pass"); } catch (e) { if (e instanceof PartGone) return new Response(`skip: ${e.message}`); return new Response(e instanceof Error ? e.stack || e.message : String(e), { status: 500 }); }
  },
};

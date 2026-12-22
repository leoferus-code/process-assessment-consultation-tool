// Runs one database test inside Cloudflare's runtime. Used only by hosts.test.ts.
import { d1Database } from "../src/database-d1.ts";
import type { D1 } from "../src/database-d1.ts";
import { cases } from "./contract.ts";

export default {
  async fetch(request: Request, env: Record<string, D1>): Promise<Response> {
    const n = Number(new URL(request.url).searchParams.get("n")), run = Object.values(cases)[n];
    if (!run) return new Response("No such test", { status: 404 });
    try { await run(d1Database(env[`DB${n}`]!)); return new Response("pass"); } catch (e) { return new Response(e instanceof Error ? e.stack || e.message : String(e), { status: 500 }); }
  },
};

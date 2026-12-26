// Runs one database test inside Cloudflare's runtime. Used only by node.test.ts and cloudflare.ts.
import { d1Database } from "../src/database-d1.ts";
import type { D1 } from "../src/database-d1.ts";
import { cases as records } from "./contract.ts";
import { cases as door } from "./door.ts";
import { cases as later } from "./later.ts";
import { cases as links } from "./links.ts";
import { PartGone } from "./needs.ts";
import { cases as parts } from "./parts.ts";
import { cases as acting } from "./acting.ts";

const cases = { ...records, ...door, ...later, ...links, ...parts, ...acting };

export default {
  async fetch(request: Request, env: Record<string, D1>): Promise<Response> {
    const n = Number(new URL(request.url).searchParams.get("n")), run = Object.values(cases)[n];
    if (!run) return new Response("No such test", { status: 404 });
    try { await run(d1Database(env[`DB${n}`]!), env[`DB${n}`]!); return new Response("pass"); } catch (e) { if (e instanceof PartGone) return new Response(`skip: ${e.message}`); return new Response(e instanceof Error ? e.stack || e.message : String(e), { status: 500 }); }
  },
};

// PACT on a client's own server, with Node.js. Everything special to it is in this file and database-sqlite.ts.
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer } from "node:http";
import type { IncomingMessage, Server } from "node:http";
import type { LibraryEntry } from "./actions.ts";
import { sqliteDatabase } from "./database-sqlite.ts";
import type { Pages } from "./pages.ts";
import type { PartFiles } from "./part.ts";
import type { Patience } from "./parts.ts";
import { signIn } from "./sign-in.ts";
import { prepare } from "./tables.ts";
import { openDoor } from "./web.ts";

export interface NodeSettings { file: string; address: string; secret: string; setupKey: string; proxyHeader?: string; backupKey?: string; library?: LibraryEntry[]; modified?: boolean; pages?: Pages; files?: PartFiles; patience?: Patience; ownServer?: boolean } // ownServer: say true only on the client's own machine. Then its owner can connect an AI on that network. Never say it when you host this copy for somebody else, or they could reach your other machines. // proxyHeader: only when a proxy in front always writes the caller's address there
const LARGEST = 25_000_000, CALLER = "x-pact-caller";

async function bodyOf(request: IncomingMessage): Promise<Buffer | null> {
  const parts: Buffer[] = []; let size = 0;
  for await (const part of request) { size += (part as Buffer).length; if (size > LARGEST) return null; parts.push(part as Buffer); }
  return Buffer.concat(parts);
}
// Which part is at work, also in what it starts and forgets about, such as a timer.
const AT_WORK = new AsyncLocalStorage<{ part: string; fault(part: string, e: unknown): void }>(), OUTSIDE = ["uncaughtException", "unhandledRejection"] as const; let running = 0;
// Without this, one forgotten "await" in a part stops the whole program. A fault of the base itself still does, the way Node.js does it, so it never goes unseen.
function outside(e: unknown): void {
  const who = AT_WORK.getStore(); if (who) return who.fault(who.part, e);
  if (OUTSIDE.some(x => process.listenerCount(x) > 1)) return;
  console.error(e instanceof Error ? e.stack : e); process.exit(1);
}
const listen = (on: 1 | -1) => { running += on; if (running === (on > 0 ? 1 : 0)) for (const x of OUTSIDE) process[on > 0 ? "on" : "off"](x, outside); };
export async function startNode(settings: NodeSettings): Promise<{ server: Server; close(): Promise<void> }> {
  const database = sqliteDatabase(settings.file);
  await prepare(database);
  const identity = await signIn({ raw: database.raw, secret: settings.secret, address: settings.address, callerHeader: CALLER, oneConnection: true });
  listen(1);
  // The parts start before the door is there, so what goes wrong until then is kept.
  let early: [string, unknown][] = [], tell = (part: string, e: unknown): void => { early.push([part, e]); };
  const door = await openDoor({ inside: (part, work) => AT_WORK.run({ part, fault: (p, e) => tell(p, e) }, work), connectors: { database, identity }, address: settings.address, secret: settings.secret, ownServer: settings.ownServer === true, ...(settings.files ? { files: settings.files } : {}), ...(settings.patience ? { patience: settings.patience } : {}), setupKey: settings.setupKey, ...(settings.backupKey ? { backupKey: settings.backupKey } : {}), library: settings.library ?? [], modified: settings.modified === true, ...(settings.pages ? { pages: settings.pages } : {}) });
  tell = door.fault; for (const [part, e] of early) tell(part, e); early = [];
  const server = createServer(async (req, res) => {
    try {
      const body = await bodyOf(req);
      if (!body) { res.writeHead(413, { connection: "close" }).end(); return; }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (v !== undefined && k !== CALLER) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
      const proxied = settings.proxyHeader ? req.headers[settings.proxyHeader.toLowerCase()] : undefined;
      headers.set(CALLER, (typeof proxied === "string" && proxied) || req.socket.remoteAddress || "unknown");
      const out = await door(new Request(new URL(req.url ?? "/", settings.address), { method: req.method ?? "GET", headers, ...(req.method === "GET" || req.method === "HEAD" ? {} : { body: new Uint8Array(body) }) }));
      const cookies = out.headers.getSetCookie();
      for (const [k, v] of out.headers) if (k !== "set-cookie") res.setHeader(k, v);
      if (cookies.length) res.setHeader("set-cookie", cookies);
      res.writeHead(out.status).end(req.method === "HEAD" ? undefined : Buffer.from(await out.arrayBuffer()));
    } catch { if (!res.headersSent) res.writeHead(400); res.end(); }
  });
  return { server, close: () => new Promise(done => server.close(() => { listen(-1); database.close(); done(); })) };
}

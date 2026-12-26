// A real PACT with a part that makes mistakes outside any request. Started by faults.test.ts, as a program of its own.
import { startNode } from "../src/host-node.ts";
import { plus } from "./parts.ts";
import { claim, secret } from "./outside.ts";

const [, , how, file, port] = process.argv, address = `http://localhost:${port}`;
const files = plus("oops", { open: (b: { db: { batch(l: object[]): Promise<unknown> } }) => { if (how === "start") setTimeout(() => { throw new Error("a timer"); }, 300); return { doors: [{ method: "GET", path: "/oops/go", open: () => { void b.db.batch([{ sql: "INSERT INTO nothing_here VALUES (1)" }]); setTimeout(() => { throw new Error("later"); }, 20); return new Response("fine"); } }] }; } });
const { server } = await startNode({ file: file!, address, secret, setupKey: claim.setupKey, files });
server.listen(Number(port), "127.0.0.1", () => { console.log("ready"); if (how === "base") setTimeout(() => { throw new Error("the base itself"); }, 100); });

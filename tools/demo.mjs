// Opens PACT on this computer, with every saved example, to look around. Everything is made up, and it is gone when you stop it.
//   npm run demo            (stop it with Ctrl + C)
//   npm run demo -- keep    (keeps what you do in the folder Backup/demo, which git ignores)
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildApp } from "../app/build.mjs";
import { startNode } from "../server/src/host-node.ts";

const here = f => fileURLToPath(new URL(f, import.meta.url)), keep = process.argv.includes("keep"), port = Number(process.env.PACT_PORT ?? 8300), folder = keep ? here("../Backup/demo") : mkdtempSync(join(tmpdir(), "pact-demo-"));
mkdirSync(folder, { recursive: true });
const keys = join(folder, "keys.json"), { secret, backupKey } = existsSync(keys) ? JSON.parse(readFileSync(keys, "utf8")) : { secret: randomBytes(32).toString("hex"), backupKey: randomBytes(32).toString("hex") };
if (keep) writeFileSync(keys, JSON.stringify({ secret, backupKey }));
const json = f => JSON.parse(readFileSync(f, "utf8")), kits = here("../kits"), library = readdirSync(kits).filter(d => existsSync(join(kits, d, "template.json"))).map(d => { const template = json(join(kits, d, "template.json")), made = join(kits, d, "demo-data.json"), demo = existsSync(made) ? json(made) : null; return { name: template.identity?.name ?? d, template, ...(demo?.collections || demo?.responses ? { demo } : {}) }; });
const address = `http://localhost:${port}`, { server, close } = await startNode({ file: join(folder, "pact.db"), address, secret, setupKey: "demo", ownServer: true, backupKey, library, pages: await buildApp() });
server.listen(port, "localhost", () => console.log(`\nPACT is running. Open ${address}\nThe setup key is: demo\nDon't use real answers here.\n`));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => close().then(() => { if (!keep) rmSync(folder, { recursive: true, force: true }); process.exit(0); }));

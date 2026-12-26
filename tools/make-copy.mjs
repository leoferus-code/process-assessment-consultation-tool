// Makes one separate copy of PACT from the engine and one or more templates (decision D25).
//   node tools/make-copy.mjs <new folder> <host: node or cloudflare> <kit folder> [another kit folder]
// A kit folder can be anywhere, also in the private repository. It uploads nothing and starts nothing.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { buildApp } from "../app/build.mjs";
import { checkSample, readTemplate } from "../engine/src/index.ts";
import { startAbouts } from "../engine/src/load.ts";
import { ABOUTS } from "../parts/list.about.ts";
import { ENGINE_VERSION } from "../server/src/records.ts";

const stop = text => { console.error(`\n${text}\n`); process.exit(1); };
const [folder, host, ...kits] = process.argv.slice(2), here = f => fileURLToPath(new URL(f, import.meta.url));
if (!folder || !["node", "cloudflare"].includes(host) || !kits.length) stop("Use it like this: node tools/make-copy.mjs <new folder> <node or cloudflare> <kit folder>");
const out = resolve(folder);
if (existsSync(out) && readdirSync(out).length) stop(`The folder ${out} already has something in it. Choose a new one, so nothing is overwritten.`);

const { parts } = await startAbouts(ABOUTS, 5000, (id, e) => stop(`The part "${id}" doesn't work: ${e.message}`));
const library = kits.map(k => {
  const file = join(resolve(k), "template.json");
  if (!existsSync(file)) stop(`There is no template.json in ${k}.`);
  const r = readTemplate(readFileSync(file, "utf8"), parts);
  if (!r.template) stop(`The template in ${k} has problems:\n${r.problems.map(p => `  - ${p.message}`).join("\n")}`);
  for (const c of r.changes) console.log(`Note, ${basename(k)}: ${c}`);
  const made = join(resolve(k), "demo-data.json"), demo = existsSync(made) ? JSON.parse(readFileSync(made, "utf8")) : null;
  if (demo) { const wrong = checkSample(r.template, demo); if (wrong.length) stop(`The made-up answers in ${k} have problems:\n${wrong.map(p => `  - ${p.message}`).join("\n")}`); }
  return { name: r.template.identity?.name ?? r.template.id, template: r.template, ...(demo?.collections || demo?.responses ? { demo } : {}) };
});

const pages = JSON.stringify(await buildApp());
const { outputFiles } = await build({
  absWorkingDir: here(".."), // so no folder name from this computer ends up in the copy
  entryPoints: [here(host === "node" ? "../server/src/host-node.ts" : "../server/src/host-cloudflare.ts")], bundle: true, format: "esm", write: false, logLevel: "error", legalComments: "eof", external: ["node:*", "cloudflare:*"],
  ...(host === "node" ? { platform: "node", target: "node22", banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' }, define: { PACT_PAGES: pages } } : { conditions: ["workerd", "worker", "import"], define: { PACT_LIBRARY: JSON.stringify(library), PACT_PAGES: pages } }),
});
const program = outputFiles[0].text, record = { engine: ENGINE_VERSION, host, made: new Date().toISOString().slice(0, 10), program: createHash("sha256").update(program).digest("hex"), templates: library.map(l => ({ id: l.template.id, version: l.template.version })) };
mkdirSync(out, { recursive: true });
const put = (name, text) => writeFileSync(join(out, name), text);
put("pact.mjs", program); put("copy.json", JSON.stringify(record, null, 2) + "\n"); put("LICENSE", readFileSync(here("../LICENSE"), "utf8")); put("NOTICE", readFileSync(here("../NOTICE"), "utf8"));

const common = `# This copy of PACT\n\nIt was made on ${record.made} with PACT ${ENGINE_VERSION}. \`copy.json\` keeps that record.\nIt has its own database, its own sign-in and its own owner. No other copy can see into it.\n\n**This is a test version.** Use made-up data only. An outside security review comes before any real answers.\n`;
if (host === "node") {
  put("templates.json", JSON.stringify(library, null, 2) + "\n");
  put("start.mjs", `// Starts this copy. Settings come from the environment, so no password or key is ever kept in this folder.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { startNode } from "./pact.mjs";

const read = f => readFileSync(new URL(f, import.meta.url), "utf8"), { PACT_ADDRESS, PACT_SECRET, PACT_SETUP_KEY = "", PACT_BACKUP_KEY, PACT_DATA, PACT_PORT = "8300", PACT_LISTEN = "127.0.0.1", PACT_PROXY_HEADER } = process.env;
for (const [name, value] of Object.entries({ PACT_ADDRESS, PACT_SECRET, PACT_DATA })) if (!value) { console.error(\`\${name} isn't set. README.md says what it is.\`); process.exit(1); }
mkdirSync(PACT_DATA, { recursive: true });
const modified = createHash("sha256").update(read("./pact.mjs")).digest("hex") !== JSON.parse(read("./copy.json")).program;
if (modified) console.log("The program in this copy was changed by hand. An update would overwrite that.");
// This copy may use an AI program on this machine or its network. Change true to false when you host this copy for somebody else.
const OWN_SERVER = true;
const { server, close } = await startNode({ ownServer: OWN_SERVER, file: \`\${PACT_DATA}/pact.db\`, address: PACT_ADDRESS, secret: PACT_SECRET, setupKey: PACT_SETUP_KEY, library: JSON.parse(read("./templates.json")), modified, ...(PACT_BACKUP_KEY ? { backupKey: PACT_BACKUP_KEY } : {}), ...(PACT_PROXY_HEADER ? { proxyHeader: PACT_PROXY_HEADER } : {}) });
server.listen(Number(PACT_PORT), PACT_LISTEN, () => console.log(\`PACT is running at \${PACT_ADDRESS}, port \${server.address().port}\`));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => close().then(() => process.exit(0)));
`);
  put("README.md", common + `\n## Settings\n- \`PACT_ADDRESS\`: where people open it. It must start with https, unless it is only for this computer.\n- \`PACT_SECRET\`: a long random text, at least 32 letters. Keep it safe. Changing it signs everyone out.\n- \`PACT_SETUP_KEY\`: a key you choose. It makes the first account, once.\n- \`PACT_BACKUP_KEY\`: at least 32 letters. Without it there are no backups. A backup can only be opened with the same key, so keep it in a second place.\n- \`PACT_DATA\`: the folder for the database.\n- \`PACT_PORT\`: 8300 if you leave it out.\n- \`PACT_LISTEN\`: leave it out, and only this computer can reach PACT.\n- \`OWN_SERVER\`, a line in \`start.mjs\`: \`true\` lets the owner connect an AI program on this machine or its network. Change it to \`false\` when you host this copy for somebody else.\n\n## Start\nWith Node.js 22.18 or newer: \`node start.mjs\`\n`);
} else {
  put("wrangler.toml", `# Fill in the two names and the database id. Never use the name or database of another tool.\nname = "CHOOSE-A-NAME"\nmain = "pact.mjs"\ncompatibility_date = "2026-12-01"\ncompatibility_flags = ["nodejs_compat"]\nworkers_dev = false\n\n[vars]\nPACT_ADDRESS = "https://CHOOSE-AN-ADDRESS"\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "CHOOSE-A-DATABASE-NAME"\ndatabase_id = "PUT-THE-ID-HERE"\n`);
  put("README.md", common + `\n## Settings\nThe name, address and database go in \`wrangler.toml\`. These three are secrets. Set each one with \`npx wrangler secret put\`, never in a file:\n- \`PACT_SECRET\`: a long random text, at least 32 letters.\n- \`PACT_SETUP_KEY\`: a key you choose. It makes the first account, once.\n- \`PACT_BACKUP_KEY\`: at least 32 letters. Keep it in a second place.\n\nThis step put nothing online. That is a separate decision.\n`);
}
console.log(`\nA new copy is in ${out}\nPACT ${ENGINE_VERSION}, for ${host}, with ${library.map(l => l.name).join(", ")}.\nNothing was started or put online. README.md in that folder says what comes next.\n`);

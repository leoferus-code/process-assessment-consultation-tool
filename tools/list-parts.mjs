// Reads the folders in parts/ and writes the three lists that start them: npm run parts
// Another folder can be named, for a test. With "check" it writes nothing, and fails when a list is old.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2), only = args.includes("check"), root = args.find(a => a !== "check") ?? fileURLToPath(new URL("../parts", import.meta.url));
const folders = existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(`${root}/${d.name}/about.ts`)).map(d => d.name).sort() : [], wrong = folders.filter(f => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f));
if (wrong.length) { console.error(`A part's folder may only use small letters, numbers and single dashes: ${wrong.join(", ")}`); process.exit(1); }
// Each file is loaded by itself, at the start. So one that fails can be left out, and the rest goes on.
const text = (name, file) => `// Made by "npm run parts" from the folders in parts/. Don't edit it by hand.\nexport const ${name} = {\n${folders.filter(f => existsSync(`${root}/${f}/${file}`)).map(f => `  "${f}": () => import("./${f}/${file}"),\n`).join("")}};\n`;
const old = [];
for (const [list, name, file] of [["list.about.ts", "ABOUTS", "about.ts"], ["list.server.ts", "SERVERS", "server.ts"], ["list.app.ts", "APPS", "app.tsx"]]) {
  const at = `${root}/${list}`, now = text(name, file), was = existsSync(at) ? readFileSync(at, "utf8").replaceAll("\r\n", "\n") : "";
  if (was === now) continue;
  old.push(list); if (!only) writeFileSync(at, now);
}
if (only && old.length) { console.error(`These lists are old: ${old.join(", ")}. Run: npm run parts`); process.exit(1); }
console.log(`Parts: ${folders.join(", ") || "none"}. ${old.length ? `Written again: ${old.join(", ")}.` : "The lists are up to date."}`);

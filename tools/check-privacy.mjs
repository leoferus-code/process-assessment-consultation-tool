// Privacy check. Run: npm run check:privacy   (or: node tools/check-privacy.mjs)
// Looks for client-specific information in this PUBLIC repository. Changes nothing.
// The rule it enforces: client build information lives only in the private repository (decision D28).
//
// Two kinds of check:
// 1. Patterns, always: email addresses, Google Drive links and file ids, Windows user folders,
//    and templates that name a client or a contact.
// 2. Client words, when the private word list can be found. The list itself is private, so it is
//    read from the private repository: ../pact-private-archive/private-words.txt, or the file named
//    in PACT_PRIVATE_WORDS. One word or phrase per line. Lines starting with # are ignored.
import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = process.cwd();
const SKIP = [/^LICENSE$/, /^NOTICE$/, /package-lock\.json$/, /^tools\/check-privacy\.mjs$/];
const files = execSync("git ls-files -z --cached --others --exclude-standard", /* new files too, before they are added */ { encoding: "utf8" }).split("\0").filter(f => f && !SKIP.some(r => r.test(f)));

const ALLOWED_EMAIL = /(@example\.(com|org)|@users\.noreply\.github\.com|noreply@anthropic\.com)$/i;
const PATTERNS = [
  { re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, what: "an email address", keep: m => ALLOWED_EMAIL.test(m) },
  { re: /(drive|docs)\.google\.com\/[^\s)"'`]+/g, what: "a Google Drive or Docs link" },
  { re: /\b(file|doc|folder) id `?[A-Za-z0-9_-]{25,}`?/gi, what: "a Google Drive file id" },
  { re: /[A-Za-z]:\\Users\\[^\s`"']+/g, what: "a Windows user folder" },
];

const wordFile = process.env.PACT_PRIVATE_WORDS || resolve(ROOT, "../pact-private-archive/private-words.txt");
const words = existsSync(wordFile)
  ? readFileSync(wordFile, "utf8").split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith("#"))
  : null;

const problems = [];
for (const f of files) {
  let text;
  try { text = readFileSync(join(ROOT, f), "utf8"); } catch { continue; }
  if (text.includes("\0")) continue; // binary
  const lines = text.split("\n");
  lines.forEach((line, n) => {
    for (const p of PATTERNS) for (const m of line.matchAll(p.re)) if (!p.keep?.(m[0])) problems.push(`${f}:${n + 1}: ${p.what}`);
    if (words) for (const w of words) if (line.toLowerCase().includes(w.toLowerCase())) problems.push(`${f}:${n + 1}: a client word from the private list`);
  });
  if (/^kits\/[^/]+\/[^/]+\.json$/.test(f)) {
    try {
      const j = JSON.parse(text);
      for (const k of ["client", "contact", "clientName"]) if (k in j) problems.push(`${f}: names a "${k}". Client kits belong in the private repository.`);
    } catch { /* not JSON we can read; the modularity check reports that */ }
  }
}

console.log("\nPACT privacy check\n");
console.log(`Files checked: ${files.length}`);
console.log(words ? `Client words checked: ${words.length} (from the private list)` : "Client words: the private list was not found, so only patterns were checked.");
if (!problems.length) { console.log("\nAll clear. No client-specific information found.\n"); process.exit(0); }
console.log("");
for (const p of problems) console.log("  - " + p);
console.log(`\nTotal: ${problems.length}. Move client material to the private repository (AGENTS.md rule 2).\n`);
process.exit(1);

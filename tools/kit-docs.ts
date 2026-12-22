// Helpers for the tests that sit beside a kit. They read the kit's own expected-results.md,
// so the expected answers live in one place. A line that no test covers fails, so nothing is skipped quietly.
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

export const read = (file: URL): string => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
export const json = (file: URL) => JSON.parse(read(file));
export const has = (file: URL): boolean => existsSync(file);
const plain = (s: string) => s.replace(/\*\*/g, "").replace(/−/g, "-").trim();

export function section(text: string, heading: string): string {
  const start = text.indexOf(heading);
  if (start < 0) throw new Error(`The document has no section "${heading}"`);
  const rest = text.slice(start + heading.length), end = rest.search(/\n## /);
  return end < 0 ? rest : rest.slice(0, end);
}
export const between = (text: string, from: string, to: string): string => {
  const a = text.indexOf(from), b = text.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`The document has no part from "${from}" to "${to}"`);
  return text.slice(a, b);
};
export const bullets = (text: string): string[] => text.split("\n").filter(l => /^- /.test(l)).map(l => plain(l.slice(2)));
export const numbered = (text: string): string[] => text.split("\n").filter(l => /^\d+\. /.test(l)).map(plain);
export const tableRows = (text: string): string[][] => text.split("\n").filter(l => /^\|/.test(l)).map(l => l.split("|").slice(1, -1).map(plain)).filter(c => !/^[-: ]+$/.test(c[0]!)).slice(1);

// "elsewhere" names lines that another test covers, and says where. They show as skipped, with the reason.
export function cover(lines: string[], handlers: Record<string, () => void>, elsewhere: Record<string, string> = {}): void {
  const used = new Set<string>();
  for (const line of lines) {
    const key = Object.keys(handlers).find(k => line.startsWith(k)), other = Object.keys(elsewhere).find(k => line.startsWith(k));
    if (key) { used.add(key); test(line, handlers[key]!); }
    else if (other) { used.add(other); test(line, { skip: elsewhere[other]! }, () => {}); }
    else test(line, () => { throw new Error("No test covers this line of the document"); });
  }
  for (const k of [...Object.keys(handlers), ...Object.keys(elsewhere)]) if (!used.has(k)) test(`A test for "${k}"`, () => { throw new Error("The document no longer has this line"); });
}

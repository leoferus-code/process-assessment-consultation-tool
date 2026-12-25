// Reads questions from a file or pasted text, on this device. It adds nothing by itself: a person ticks what to keep.
import type { Kind } from "./edit.ts";
import { W } from "./words.ts";

const MOST = 200, BIGGEST = 5e6, UNPACKED = 3e7, B = W.build.bring;
export interface Line { text: string; kind: Kind | ""; yes?: boolean; why: "" | "repeat" | "notQuestion" | "heading"; on: boolean }
export interface Lines { list: Line[]; more: number }
interface Raw { text: string; kind?: Kind | ""; yes?: boolean; sure?: boolean }

export function readTable(text: string): string[][] {
  const first = text.slice(0, text.indexOf("\n") + 1 || undefined), mark = ["\t", ";", ","].sort((a, b) => first.split(b).length - first.split(a).length)[0], rows: string[][] = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === mark) { rows.at(-1)!.push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1)!.push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}
// How a question is answered, when the file says so in words this knows. Anything else stays undecided.
export function kindFrom(word: string | undefined): Kind | "" {
  const w = (word || "").toLowerCase();
  return !w ? "" : /all that apply|several|multi/.test(w) ? "many" : /yes|partly|checklist|rat(e|ing)|scale|score|choice|\d\s*(-|to|–)\s*\d/.test(w) ? "scale" : /number|count|how many/.test(w) ? "number" : /date|day/.test(w) ? "date" : /text|open|comment|own words|written/.test(w) ? "text" : "";
}
export const bare = (line: string) => line.replace(/^\s*(?:[-*•▪◦‣–]|\(?(?:q(?:uestion)?\s*)?\d{1,3}(?:\.\d{1,2})*\s*[.):]|q(?:uestion)?\s*\d{1,3}\s*[-–]?|\(?[a-z]\))\s+/i, "").trim();
function marked(found: Raw[], already: string[]): Lines {
  const seen = new Set(already.map(q => q.trim().toLowerCase())), asks = (f: Raw) => /\?["”')]?$/.test(f.text), some = found.some(asks);
  return { more: Math.max(0, found.length - MOST), list: found.slice(0, MOST).map((f): Line => { const key = f.text.toLowerCase(), repeat = seen.has(key); seen.add(key); const why = repeat ? "repeat" as const : f.sure || asks(f) ? "" as const : some ? "notQuestion" as const : /:$/.test(f.text) || f.text.split(/\s+/).length < 3 ? "heading" as const : "" as const; return { text: f.text, kind: f.kind || "", ...(f.yes ? { yes: true } : {}), why, on: !why }; }) };
}
export function fromRows(rows: string[][], already: string[] = []): Lines {
  const head = rows[0]!.map(c => c.toLowerCase()), at = head.findIndex(c => /^(questions?|items?|statements?|question text|pregunta)$/.test(c)), how = head.findIndex(c => /^(answer|answers|answer type|type|response|response type|how)$/.test(c)), width = Math.max(...rows.map(r => r.length)), length = (i: number) => rows.reduce((n, r) => n + (r[i] || "").length, 0);
  const column = at >= 0 ? at : [...Array(width).keys()].sort((a, b) => length(b) - length(a))[0]!, body = at >= 0 ? rows.slice(1) : rows;
  return marked(body.map((r): Raw => ({ text: bare(r[column] || ""), kind: how >= 0 ? kindFrom(r[how]) : "", yes: how >= 0 && /yes|partly|checklist/i.test(r[how] ?? ""), sure: at >= 0 })).filter(f => f.text), already);
}
export const fromText = (text: string, already: string[] = []): Lines => marked(text.split(/\r?\n/).map(l => ({ text: bare(l) })).filter(l => l.text), already);

const decode = (bytes: Uint8Array) => { const t = new TextDecoder("utf-8").decode(bytes); return (t.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : t).replace(/^\uFEFF/, ""); };
const plain = (xml: string) => xml.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
// Word and Excel files are zip packages. This opens only the pieces it needs, and stops if they grow too large.
async function unpack(bytes: Uint8Array, wanted: RegExp): Promise<Record<string, string>> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out: Record<string, string> = {};
  let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a package");
  let at = v.getUint32(end + 16, true), room = UNPACKED;
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), length = v.getUint16(at + 28, true), start = v.getUint32(at + 42, true), name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + length));
    at += 46 + length + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    if (!wanted.test(name)) continue;
    const from = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true), data = bytes.slice(from, from + size);
    if (method === 0) { if ((room -= data.length) < 0) throw new Error("too big"); out[name] = decode(data); continue; }
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), chunks: Uint8Array<ArrayBuffer>[] = [];
    for (;;) { const { done, value } = await reader.read(); if (done) break; if ((room -= value.length) < 0) throw new Error("too big"); chunks.push(value as Uint8Array<ArrayBuffer>); }
    out[name] = decode(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  }
  return out;
}
// Every <tag>…</tag> in a row, reading the text once from front to back. A broken file can't make it look twice.
function blocks(xml: string, tag: string): { head: string; inside: string }[] {
  const out: { head: string; inside: string }[] = []; let at = 0;
  for (;;) {
    const from = xml.indexOf(`<${tag}`, at); if (from < 0) return out;
    if (!/[\s>/]/.test(xml[from + tag.length + 1] ?? "")) { at = from + tag.length + 1; continue; }
    const end = xml.indexOf(">", from); if (end < 0) return out;
    if (xml[end - 1] === "/") { out.push({ head: xml.slice(from, end), inside: "" }); at = end + 1; continue; }
    const close = xml.indexOf(`</${tag}>`, end); if (close < 0) return out;
    out.push({ head: xml.slice(from, end), inside: xml.slice(end + 1, close) }); at = close + tag.length + 3;
  }
}
const words = (xml: string) => [...xml.matchAll(/<(?:w:)?t(?:\s[^<>]*)?>([^<]*)<\/(?:w:)?t>|<w:(?:tab|br)(?:\s[^<>]*)?\/>/g)].map(m => (m[1] === undefined ? " " : plain(m[1]))).join("");
// A line ends where a paragraph ends. A text box inside a paragraph is a line of its own, and nothing around it gets lost.
const lines = (xml: string) => xml.split("</w:p>").map(p => p.split("<w:txbxContent>").map(x => words(x).trim()).filter(Boolean).join("\n")).join("\n");
async function excelRows(bytes: Uint8Array): Promise<string[][]> {
  const all = await unpack(bytes, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/), shared = blocks(all["xl/sharedStrings.xml"] || "", "si").map(b => words(b.inside)), number = (s: string) => Number(s.match(/\d+/)![0]), sheets = Object.keys(all).filter(n => /sheet\d/.test(n)).sort((a, b) => number(a) - number(b)), column = (ref: string) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  if (!sheets.length) throw new Error("not an Excel file");
  for (const s of sheets) {
    const rows = blocks(all[s]!, "row").map(r => { const cells: string[] = []; blocks(r.inside, "c").forEach((c, n) => { const ref = c.head.match(/ r="([A-Z]+)\d+"/)?.[1], value = c.inside.match(/<v>([^<]*)<\/v>/)?.[1]; cells[Math.min(ref ? column(ref) : n, 200)] = (/ t="s"/.test(c.head) ? shared[Number(value)] : / t="inlineStr"/.test(c.head) ? words(c.inside) : plain(value || ""))?.trim() || ""; }); return Array.from(cells, x => x || ""); }).filter(r => r.some(Boolean));
    if (rows.length) return rows;
  }
  return [];
}
// The rows of a table, for a part that wants something else from it than questions. "excel" matters for dates, because Excel keeps them as numbers.
export const TABLES = ".xlsx,.csv,.tsv";
export async function readRows(name: string, bytes: Uint8Array): Promise<{ rows: string[][]; excel: boolean } | { wrong: "big" | "kind" | "empty" | "broken" }> {
  const end = name.toLowerCase().split(".").pop() ?? "", excel = end === "xlsx";
  if (bytes.length > BIGGEST) return { wrong: "big" };
  if (!TABLES.split(",").includes(`.${end}`)) return { wrong: "kind" };
  try { const rows = excel ? await excelRows(bytes) : readTable(decode(bytes)); return rows.length ? { rows, excel } : { wrong: "empty" }; } catch { return { wrong: "broken" }; }
}
export const ACCEPTS = ".docx,.xlsx,.csv,.tsv,.txt,.md";
export async function readQuestions(name: string, bytes: Uint8Array, already: string[] = []): Promise<Lines | { problem: string }> {
  const end = name.toLowerCase().split(".").pop() ?? "";
  if (bytes.length > BIGGEST) return { problem: B.big };
  if (!ACCEPTS.split(",").includes(`.${end}`)) return { problem: B.kind };
  try {
    let found: Lines = { list: [], more: 0 };
    if (end === "docx") { const doc = (await unpack(bytes, /^word\/document\.xml$/))["word/document.xml"]; if (!doc) throw new Error("not a Word file"); found = fromText(lines(doc), already); }
    else if (end === "txt" || end === "md") found = fromText(decode(bytes), already);
    else { const rows = end === "xlsx" ? await excelRows(bytes) : readTable(decode(bytes)); if (rows.length) found = fromRows(rows, already); }
    return found.list.length ? found : { problem: B.empty };
  } catch { return { problem: B.broken }; }
}

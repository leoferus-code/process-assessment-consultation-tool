// Reads questions from a file or pasted text. Everything happens on this device: nothing is sent anywhere.
// It never adds anything by itself. It returns what it found, and a person ticks what to keep.

const MOST = 200, BIGGEST = 5e6, UNPACKED = 3e7;

// ---------- Rows and lines ----------

export function readTable(text) {
  const first = text.slice(0, text.indexOf("\n") + 1 || undefined), mark = ["\t", ";", ","].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === mark) { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1).push(cell);
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}

// How a question is answered, when the file says so in words this knows. Anything else stays undecided.
export function kindFrom(word) {
  const w = (word || "").toLowerCase();
  return !w ? "" : /yes|partly|checklist/.test(w) ? "yes" : /rat(e|ing)|scale|score|\d\s*(-|to|–)\s*\d/.test(w) ? "scale" : /text|open|comment|own words|written/.test(w) ? "words" : "";
}

const bare = line => line.replace(/^\s*(?:[-*•▪◦‣–]|\(?(?:q(?:uestion)?\s*)?\d{1,3}(?:\.\d{1,2})*\s*[.):]|q(?:uestion)?\s*\d{1,3}\s*[-–]?|\(?[a-z]\))\s+/i, "").trim();

// Marks what looks like a question. The person has the last word.
function marked(found, already) {
  const seen = new Set(already.map(q => q.trim().toLowerCase())), ask = f => /\?["”')]?$/.test(f.text), asks = found.some(ask);
  const list = found.slice(0, MOST).map(f => {
    const key = f.text.toLowerCase(), repeat = seen.has(key);
    seen.add(key);
    const why = repeat ? "Already on your list" : f.sure || ask(f) ? "" : asks ? "Doesn't look like a question" : /:$/.test(f.text) || f.text.split(/\s+/).length < 3 ? "Looks like a heading" : "";
    return { text: f.text, kind: f.kind || "", why, on: !why };
  });
  if (found.length > MOST) list.more = found.length - MOST;
  return list;
}

export function fromRows(rows, already = []) {
  const head = rows[0].map(c => c.toLowerCase()), at = head.findIndex(c => /^(questions?|items?|statements?|question text|pregunta)$/.test(c)), how = head.findIndex(c => /^(answer|answers|answer type|type|response|response type|how)$/.test(c));
  const width = Math.max(...rows.map(r => r.length)), length = i => rows.reduce((n, r) => n + (r[i] || "").length, 0);
  const column = at >= 0 ? at : [...Array(width).keys()].sort((a, b) => length(b) - length(a))[0], body = at >= 0 ? rows.slice(1) : rows;
  return marked(body.map(r => ({ text: bare(r[column] || ""), kind: how >= 0 ? kindFrom(r[how]) : "", sure: at >= 0 })).filter(f => f.text), already);
}
export function fromText(text, already = []) {
  const lines = text.split(/\r?\n/).map(l => ({ text: bare(l) })).filter(l => l.text);
  return marked(lines, already);
}

// ---------- Files ----------

const decode = bytes => { const t = new TextDecoder("utf-8").decode(bytes); return (t.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : t).replace(/^\uFEFF/, ""); };
const plain = xml => xml.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");

// Word and Excel files are zip packages. This opens only the pieces it needs.
async function unpack(bytes, wanted) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = {};
  let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a package");
  let at = v.getUint32(end + 16, true), room = UNPACKED;
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nameLength = v.getUint16(at + 28, true), start = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    if (!wanted.test(name)) continue;
    const from = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true), data = bytes.subarray(from, from + size);
    if (method === 0) { out[name] = decode(data); continue; }
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), chunks = [];
    for (;;) { const { done, value } = await reader.read(); if (done) break; if ((room -= value.length) < 0) throw new Error("too big"); chunks.push(value); }
    out[name] = decode(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  }
  return out;
}
const words = xml => [...xml.matchAll(/<(?:w:)?t(?:\s[^>]*)?>([^<]*)<\/(?:w:)?t>|<w:(?:tab|br)\b[^>]*\/>/g)].map(m => (m[1] === undefined ? " " : plain(m[1]))).join("");
async function wordLines(bytes) {
  const doc = (await unpack(bytes, /^word\/document\.xml$/))["word/document.xml"];
  if (!doc) throw new Error("not a Word file");
  return [...doc.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(m => words(m[0]).trim()).join("\n");
}
async function excelRows(bytes) {
  const all = await unpack(bytes, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/), shared = [...(all["xl/sharedStrings.xml"] || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => words(m[1]));
  const sheets = Object.keys(all).filter(n => /sheet\d/.test(n)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]);
  if (!sheets.length) throw new Error("not an Excel file");
  const column = ref => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  for (const s of sheets) {
    const rows = [...all[s].matchAll(/<row[ >][\s\S]*?<\/row>/g)].map(r => { const cells = []; for (const c of r[0].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const value = (c[3] || "").match(/<v>([^<]*)<\/v>/)?.[1]; cells[Math.min(column(c[1]), 200)] = (/t="s"/.test(c[2]) ? shared[Number(value)] : /t="inlineStr"/.test(c[2]) ? words(c[3] || "") : plain(value || ""))?.trim() || ""; } return Array.from(cells, x => x || ""); }).filter(r => r.some(Boolean));
    if (rows.length) return rows;
  }
  return [];
}

export const ACCEPTS = ".docx,.xlsx,.csv,.tsv,.txt,.md";
export async function readQuestions(name, bytes, already = []) {
  const end = name.toLowerCase().split(".").pop(), no = problem => ({ problem });
  if (bytes.length > BIGGEST) return no("This file is over 5 MB. Copy the questions and paste them instead.");
  if (end === "pdf" || end === "doc" || end === "xls") return no(`PACT can't read ${end === "pdf" ? "PDF files" : "this older kind of file"} yet. Open it, copy the questions, and paste them below.`);
  if (!ACCEPTS.split(",").includes(`.${end}`)) return no("PACT can read Word, Excel, CSV and plain text files. For anything else, copy the questions and paste them below.");
  try {
    let found;
    if (end === "docx") found = fromText(await wordLines(bytes), already);
    else if (end === "xlsx") { const rows = await excelRows(bytes); found = rows.length ? fromRows(rows, already) : []; }
    else { const text = decode(bytes), rows = end === "txt" || end === "md" ? null : readTable(text); found = rows ? (rows.length ? fromRows(rows, already) : []) : fromText(text, already); }
    return found.length ? { found } : no("PACT found no text in this file. Nothing was added.");
  } catch { return no("PACT couldn't open this file. It may be damaged or locked with a password. Nothing was added."); }
}

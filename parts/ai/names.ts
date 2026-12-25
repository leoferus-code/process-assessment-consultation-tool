// Takes out the names PACT knows. It compares without accents, capital letters, hyphens and apostrophes, and with the usual spellings.
// A nickname or a description it can't know. That is said on the screens, wherever comments or names are about to leave.
export interface Name { find: RegExp; whole: boolean; ordinary: boolean } // whole: the full name or email. ordinary: this part is also a common word

const OTHER: Record<string, string> = { ß: "ss", ẞ: "ss", ø: "o", æ: "ae", œ: "oe", đ: "d", ð: "d", ł: "l", ı: "i", þ: "th", "‐": "-", "‑": "-", "‒": "-", "–": "-", "—": "-", "−": "-", "’": "'", "‘": "'", "ʼ": "'", "`": "'", "´": "'", "ʻ": "'" };
const one = (c: string) => OTHER[c] ?? OTHER[c.toLowerCase()] ?? c.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
// The same text in plain letters, and for each of them where it came from.
function fold(text: string): { flat: string; at: number[] } { let flat = ""; const at: number[] = []; let i = 0; for (const c of text) { const f = one(c); for (let k = 0; k < f.length; k++) at.push(i); flat += f; i += c.length; } at.push(i); return { flat, at }; }

// Languages that don't put spaces between words. There a name can stand in the middle of a line.
const TOGETHER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
// Little words inside a longer name, such as "de la". By themselves they point at nobody.
const LITTLE = new Set("de la las los van der den von zu di da do dos das del della el al bin ibn le du ten ter y e af av of dr mr mrs ms jr sr".split(" "));
const COMMON = new Set("will mark grace may rose hope faith joy art bill jack rich frank drew pat sue gene dawn summer april june august ray dean chase grant max miles norm rob rusty sandy skip stone wade young long short brown white black green gray day king page price reed wood hill lane park field ford cook baker carter mason hunter parker taylor turner walker ward bishop major person an do my no so be in on or us li jo ed bo".split(" "));

function pattern(part: string): string {
  let out = "";
  for (const c of part.normalize("NFKC")) { const d = c.toLowerCase().normalize("NFKD"); out += /^[aou]\u0308$/.test(d) || /^[øœæ]$/i.test(c) ? `${one(c)[0]}\u0001` : /^a\u030a$/.test(d) ? "a\u0002" : one(c); }
  // ü is also written ue, and the other way round. The same for ö, ä, å and ß.
  return out.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/([aou])e/g, "$1e?").replace(/aa/g, "aa?").replace(/ss/g, "ss?").replaceAll("\u0001", "e?").replaceAll("\u0002", "a?").replace(/[-']/g, "[-' ]*");
}
const edge = (p: string, name: string) => (TOGETHER.test(name) ? p : `(?<![\\p{L}\\p{N}])(?:${p})(?![\\p{L}\\p{N}])`);

export function nameFinder(people: string[], own = ""): Name[] {
  const parts = new Map<string, Name>(), whole = new Map<string, Name>(), ordinary = new Set(own.normalize("NFKC").match(/(?<![\p{L}\p{N}])\p{Ll}[\p{L}]*/gu) ?? []);
  const add = (to: Map<string, Name>, p: string, name: string, isWhole: boolean) => { if (!to.has(p)) to.set(p, { find: new RegExp(edge(p, name), "gu"), whole: isWhole, ordinary: COMMON.has(name.toLowerCase()) || ordinary.has(name.toLowerCase()) }); };
  for (const said of people) {
    const name = said.normalize("NFKC").trim(); if ([...name].length < 2) continue;
    if (name.includes("@")) { add(whole, pattern(name), name, true); continue; }
    const words = name.split(/[\s,.()]+/).filter(Boolean), pieces = words.flatMap(w => [w, ...w.split(/[-‐‑–]/), ...w.split(/[-'’‘‐‑–]/)]).filter(w => (w.match(/\p{L}/gu) ?? []).length >= 2), count = words.length;
    add(whole, words.map(pattern).join("[-'., ]*"), name, true);
    for (const w of new Set(pieces)) if (!(count > 2 && LITTLE.has(w.toLowerCase()))) add(parts, pattern(w), w, false);
  }
  return [...whole.values(), ...parts.values()];
}

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu, PHONE = /(?<![\p{L}\d])[+(]?\d[\d\s()./-]{5,}\d(?![\p{L}\d])/gu;
const isPhone = (s: string) => { const n = s.replace(/\D/g, "").length; return !/^\d{4}-\d{2}-\d{2}$/.test(s) && (/^[+0(]/.test(s) ? n >= 7 : n >= 9); };
const big = (s: string) => /^[^\p{L}]*\p{Lu}/u.test(s);

function takeOut(text: string, names: Name[], keep: (said: string, n: Name, from: number, to: number) => boolean): string {
  const { flat, at } = fold(text), spots: [number, number][] = [];
  for (const n of names) for (const m of flat.matchAll(n.find)) { if (!m[0]) continue; const from = at[m.index]!, to = at[m.index + m[0].length]!; if (to > from && !keep(text.slice(from, to), n, from, to)) spots.push([from, to]); }
  let out = "", i = 0;
  for (const [from, to] of spots.sort((a, b) => a[0] - b[0] || b[1] - a[1])) { if (to <= i) continue; const between = text.slice(i, Math.max(i, from)); if (!(out.endsWith("[name]") && /^[\s\-'’]*$/.test(between))) out += `${between}[name]`; i = to; }
  return out + text.slice(i);
}
// What goes out: when in doubt, it is a name. "own" are the project's own sentences, such as its questions. Only there a common word in small letters stays.
export function withoutNames(said: string, names: Name[], own: string[] = []): string {
  const text = said.normalize("NFKC").replace(EMAIL, "[email]").replace(PHONE, m => (isPhone(m) ? "[phone number]" : m)), safe: [number, number][] = [];
  for (const o of own) for (let i = text.indexOf(o); i >= 0; i = text.indexOf(o, i + o.length)) safe.push([i, i + o.length]);
  return takeOut(text, names, (s, n, from, to) => !n.whole && !big(s) && safe.some(([a, b]) => from >= a && to <= b));
}
// What an AI wrote: part of a name needs its capital letter there, because many names are also ordinary words. "sent": names that were in the facts may stay.
export function hideNames(said: string, names: Name[], sent: string): string {
  const text = said.normalize("NFKC"), begins = (at: number) => /(?:^|[.!?:"]\s*)$/.test(text.slice(0, at));
  return takeOut(text, names, (s, n, from) => sent.includes(s) || (!n.whole && (!big(s) || (n.ordinary && begins(from)))));
}
export const ownTexts = (kit: any): string[] => [...new Set([...(kit?.items ?? []).flatMap((i: any) => [i.text, i.title, i.name, i.fix]), ...(kit?.sections ?? []).map((s: any) => s.name), ...(kit?.rules ?? []).flatMap((r: any) => [r.explain, r.short]), ...(kit?.sources ?? []).map((s: any) => s.title)].filter((t): t is string => typeof t === "string" && t.trim().length >= 8).map(t => t.normalize("NFKC").trim()))];

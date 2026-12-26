// Takes out the names PACT knows. It compares without accents, capital letters, hyphens and apostrophes, and with the usual spellings.
// No list knows the endings of every language, so a word that goes on after a known name is taken out too, and text in other letters than Latin stays here.
// A nickname, a description or an unusual form it can't know. That is said on the screens, wherever comments or names are about to leave.
export interface Name { find: RegExp; whole: boolean; ordinary: boolean; short: boolean; letters: number } // whole: the full name or email. ordinary: this part is also a common word. short: only the first letters, such as "M.L."

const OTHER: Record<string, string> = { ß: "ss", ẞ: "ss", ø: "o", æ: "ae", œ: "oe", đ: "d", ð: "d", ł: "l", ı: "i", þ: "th", "‐": "-", "‑": "-", "‒": "-", "–": "-", "—": "-", "−": "-", "’": "'", "‘": "'", "ʼ": "'", "`": "'", "´": "'", "ʻ": "'" };
const one = (c: string) => OTHER[c] ?? OTHER[c.toLowerCase()] ?? c.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
// The same text in plain letters, and for each of them where it came from.
function fold(text: string): { flat: string; at: number[] } { let flat = ""; const at: number[] = []; let i = 0; for (const c of text) { const f = one(c); for (let k = 0; k < f.length; k++) at.push(i); flat += f; i += c.length; } at.push(i); return { flat, at }; }

// Languages that don't put spaces between words. There a name can stand in the middle of a line.
const TOGETHER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
// Names that are ordinary words too. Only used for what an AI wrote, at the start of a sentence.
const COMMON = new Set("will mark grace may rose hope faith joy art bill jack rich frank drew pat sue gene dawn summer april june august ray dean chase grant max miles norm rob rusty sandy skip stone wade young long short brown white black green gray day king page price reed wood hill lane park field ford cook baker carter mason hunter parker taylor turner walker ward bishop major person an do my no so be in on or us li jo ed bo".split(" "));

// One piece of a pattern for each letter. ü is also written ue, and the other way round. The same for ö, ä, å and ß.
function letters(part: string): string[] {
  const out: string[] = [], safe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const c of part.normalize("NFKC")) {
    const d = c.toLowerCase().normalize("NFKD"), f = one(c), last = out.at(-1);
    if (/^[aou]\u0308$/.test(d) || /^[øœæ]$/i.test(c)) out.push(`${f[0]}e?`); else if (/^a\u030a$/.test(d)) out.push("aa?"); else if (f === "ss") out.push("ss?");
    else if (/^[-']$/.test(f)) out.push("[-' ]*"); else if ((f === "e" && /^[aou]$/.test(last ?? "")) || (f === "s" && last === "s") || (f === "a" && last === "a")) out[out.length - 1] = `${last}${f}?`; else out.push(safe(f));
  }
  return out;
}
// The end of a line may break a name in two, with a hyphen or without, and so may a dot. In a longer name a space may, too.
const BREAK = "(?:-?[ \\t]*\\n\\s*|-\\s+|[._*])?", SPACED = BREAK.replace("[._*]", "[._* ]"), plainly = (part: string) => [...part.normalize("NFKC")].flatMap(c => [...one(c)]).map(c => (/[-']/.test(c) ? "[-' ]*" : c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))), pattern = (part: string) => { const gap = plainly(part).length >= 5 ? SPACED : BREAK; return `(?:${letters(part).join(gap)}|${plainly(part).join(gap)})`; };
const more = (name: string) => (size(name) > 3 ? 6 : 4); // a word may go on with this many letters after a known name
const edge = (p: string, name: string, goesOn = false) => (TOGETHER.test(name) ? p : `(?<![\\p{L}\\p{N}])(?:${p})${goesOn ? `\\p{L}{0,${more(name)}}` : ""}(?![\\p{L}\\p{N}])`), size = (name: string) => (name.match(/\p{L}/gu) ?? []).length, long = (name: string) => [...name].flatMap(c => [...one(c)]).filter(c => /\p{L}/u.test(c)).length >= 3;

// A role such as "Guide". Only used for a placeholder such as "Guide B".
export const rolesOf = (kit: any): string[] => [...(kit?.organization?.roles ?? []), ...(kit?.organization?.perspectives ?? [])].map((x: any) => x?.label).filter((x): x is string => typeof x === "string");
const flat = (t: string) => fold(t.normalize("NFKC")).flat.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Remarks in brackets that say something about the entry, not about a person. Only when the whole bracket is made of these.
const REMARK = new Set("made up fictional fictitious invented imaginary pretend example examples sample test demo placeholder".split(" ")), SOMEBODY = new Set("person official user participant member guest visitor respondent tester employee colleague somebody someone".split(" "));
const isRemark = (inside: string) => { const w = flat(inside).split(" "); return w.every(x => REMARK.has(x)); };
// Written exactly like this, in small letters, these don't count by themselves. So an owner typed as "the night team" doesn't take "the" out of every text. With a capital or an accent they do, such as "Thế", and in a whole name too. The list stays this short: "an", "a", "in" and "will" are names somewhere.
const SMALL = new Set("the of and for with at from".split(" ")); // "to" is a name too
// The one rule: every word of a known person's name counts as a name, always and everywhere, also in the project's own name, its roles and its questions. Losing an ordinary word is better than sending a name.
// Three things don't count: the few words in SMALL, a remark in brackets, and the common word in a placeholder, such as "Person 1" and "Person 2": nothing but that word and one letter or number, and at least two people who share the word. Somebody who is the only one is a name.
// "own": the project's questions and rules. They only say which names are ordinary words too, for hideNames. "roles": what rolesOf gives.
export function nameFinder(people: string[], own = "", roles: string[] = []): Name[] {
  const parts = new Map<string, Name>(), whole = new Map<string, Name>(), ordinary = new Set(own.normalize("NFKC").match(/(?<![\p{L}\p{N}])\p{Ll}[\p{L}]*/gu) ?? []), somebody = new Set([...SOMEBODY, ...roles.map(flat)]);
  const add = (to: Map<string, Name>, p: string, name: string, more: { whole?: boolean; short?: boolean; goesOn?: boolean } = {}) => { if (!to.has(p)) to.set(p, { find: new RegExp(edge(p, name, more.goesOn), "gu"), whole: more.whole === true, short: more.short === true, letters: size(name), ordinary: COMMON.has(name.toLowerCase()) || SMALL.has(flat(name)) || ordinary.has(name.toLowerCase()) }); };
  const wordsOf = (t: string) => t.split(/[^\p{L}\p{M}\p{N}'’‘ʼ`´ʻ‐‑‒–—−-]+/u).map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "")).filter(Boolean);
  // Who is "Person 1" here, and who is the other one with that word?
  const placeOf = (real: string[][], outside: string) => /^(.+?)\s+(\p{L}|\d+)$/u.exec(real.length === 1 ? flat(outside) : ""), read = (name: string) => { const inside: string[] = [], outside = name.replace(/\(([^()]*)\)|\[([^[\]]*)\]/g, (_, a, b) => { const t = String(a ?? b); if (!isRemark(t)) inside.push(t); return " "; }), real = [outside, ...inside].map(wordsOf).filter(w => w.length); return { real, place: placeOf(real, outside) }; };
  const marks = new Map<string, Set<string>>(); for (const said of people) if (!said.includes("@")) { const p = read(said.normalize("NFKC").trim()).place; if (p) marks.set(p[1]!, (marks.get(p[1]!) ?? new Set()).add(p[2]!)); }
  for (const said of people) {
    const name = said.normalize("NFKC").trim(); if ([...name].length < 2) continue;
    // Of an email address, the words before the @ are names too.
    if (name.includes("@")) { add(whole, pattern(name), name, { whole: true }); for (const w of name.split("@")[0]!.split(/[^\p{L}\p{M}]+/u)) if (size(w) >= 3) add(parts, pattern(w), w, { goesOn: long(w) && !SMALL.has(flat(w)) }); continue; }
    const { real, place } = read(name);
    // The whole name, the name before the brackets, and the one in them, such as "Bob (Robert Smith)".
    const forms = [wordsOf(name), ...real];
    for (const w of forms) { const all = w.join(" "); if (size(all) < 2) continue; add(whole, w.map(pattern).join("[-'.,_\\s]*"), all, { whole: true, goesOn: long(all) }); }
    for (const w of real) if (w.length > 1) add(whole, w.map(x => `${letters(x)[0]}\\.`).join("\\s?"), w.map(x => x[0]).join(""), { short: true });
    if (place && somebody.has(place[1]!) && marks.get(place[1]!)!.size > 1) continue;
    for (const w of new Set(real.flat().flatMap(w => [w, ...w.split(/[-‐‑–]/), ...w.split(/[-'’‘‐‑–]/)]))) if (size(w) >= 2) { add(parts, pattern(w), w, { goesOn: long(w) && !SMALL.has(flat(w)) }); if (long(w)) add(parts, [...w].filter(c => /\p{L}/u.test(c)).map(c => [...one(c)].join("[\\s._*-]*")).join("[\\s._*-]+"), w); } // the second one: M a r i a
  }
  return [...whole.values(), ...parts.values()];
}
// Letters in which PACT can't find names safely, because it doesn't know how a name changes there. "own": the project's own words don't count.
const OTHERS = /[^\P{L}\p{Script=Latin}]/u;
export const otherLetters = (said: string, own: string[] = []): boolean => { let t = visibleForm(said); if (!OTHERS.test(t)) return false; for (const o of own) if (OTHERS.test(o)) t = t.replaceAll(visibleForm(o), " "); return OTHERS.test(t); };
// The project's own texts in those letters that may go: only the ones in which nothing looks like a known name. A name has other endings there, so its first letters are enough.
export function ownLetters(own: string[], people: string[]): string[] {
  const starts = [...new Set(people.filter(p => OTHERS.test(p)).flatMap(p => flat(p).split(" ")).filter(w => OTHERS.test(w)).flatMap(w => { const c = [...w.normalize("NFC")]; return TOGETHER.test(w) || /\p{Script=Hangul}/u.test(w.normalize("NFC")) ? (c.length < 2 ? [w] : c.slice(1).map((x, i) => (c[i]! + x).normalize("NFKD"))) : [[...w].slice(0, 3).join("")]; }))];
  return own.filter(o => { const t = flat(o); return !starts.some(s => t.includes(s)); });
}
const visibleForm = (t: string) => t.normalize("NFKC").trim();
// Every text in the project file, the longest first.
export const kitTexts = (kit: unknown): string[] => { const out = new Set<string>(), walk = (v: unknown): void => { if (typeof v === "string") { if (v.trim().length > 1) out.add(v.trim()); } else if (v && typeof v === "object") Object.values(v).forEach(walk); }; walk(kit); return [...out].sort((a, b) => b.length - a.length); };

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu, PHONE = /(?<![\p{L}\d])[+(]?\d[\d\s()./-]{5,}\d(?![\p{L}\d])/gu;
const isPhone = (s: string) => { const n = s.replace(/\D/g, "").length; return !/^\d{4}-\d{2}-\d{2}$/.test(s) && (/^[+0(]/.test(s) ? n >= 7 : n >= 9); };
const big = (s: string) => /^[^\p{L}]*\p{Lu}/u.test(s);

function takeOut(text: string, names: Name[], keep: (said: string, n: Name, from: number) => boolean): string {
  const { flat, at } = fold(text), spots: [number, number][] = [];
  for (const n of names) for (const m of flat.matchAll(n.find)) { if (!m[0]) continue; const from = at[m.index]!, to = at[m.index + m[0].length]!; if (to > from && !keep(text.slice(from, to), n, from)) spots.push([from, to]); }
  let out = "", i = 0;
  for (const [from, to] of spots.sort((a, b) => a[0] - b[0] || b[1] - a[1])) { if (to <= i) continue; const between = text.slice(i, Math.max(i, from)); if (!(out.endsWith("[name]") && /^[\s_\-'’]*$/.test(between))) out += `${between}[name]`; i = to; }
  // The first letter of another name beside it, such as "J. [name]".
  return (out + text.slice(i)).replace(/(?<![\p{L}\p{N}.])(?:\p{L}\.[\s-]*){1,3}(?=\[name\])|(?<![\p{L}\p{N}'’])(?![AI]\s)\p{Lu}\s+(?=\[name\])/gu, "").replace(/\[name\]\s+\p{Lu}\.(?=\s|$)/gu, "[name]");
}
// "M.L." counts only in capital letters.
const small = (s: string, n: Name) => n.short && s !== s.toUpperCase();
// What goes out: when in doubt, it is a name. The project's own name and questions get no other treatment.
export function withoutNames(said: string, names: Name[]): string {
  const text = said.normalize("NFKC").replace(EMAIL, "[email]").replace(PHONE, m => (isPhone(m) ? "[phone number]" : m));
  return takeOut(text, names, (s, n) => small(s, n) || (!n.whole && SMALL.has(s)));
}
// What an AI wrote: part of a name needs its capital letter there, because many names are also ordinary words. "sent": names that were in the facts may stay.
export function hideNames(said: string, names: Name[], sent: string): string {
  const text = said.normalize("NFKC"), begins = (at: number) => /(?:^|[.!?:"]\s*)$/.test(text.slice(0, at));
  return takeOut(text, names, (s, n, from) => sent.includes(s) || small(s, n) || size(s) > n.letters + 2 || (!n.whole && !n.short && (!big(s) || (n.ordinary && begins(from)))));
}

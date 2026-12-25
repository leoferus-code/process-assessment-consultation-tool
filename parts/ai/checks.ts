// Checks on what an AI wrote: are its numbers PACT's numbers, and does it repeat a name it shouldn't?
export interface Value { name: string; value: number | string | null; unit?: string }

const NEAR = 1e-9;
// Digits from any script become 0 to 9.
const plain = (text: string) => text.normalize("NFKC").replace(/\p{Nd}/gu, d => { if (/[0-9]/.test(d)) return d; const c = d.codePointAt(0)!; let n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c - n - 1))) n++; return String(n); });

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const WORDS = new RegExp(`\\b(?:(${TENS.slice(2).join("|")})(?:[- ](${ONES.slice(1, 10).join("|")}))?|(${ONES.join("|")}))(?: (hundred|thousand|million))?\\b`, "gi");
// Words that say a share or a comparison. NaN: a comparison is always a new calculation, so it never matches.
const SHARES: [RegExp, number[]][] = [[/\bhalf\b|\bhalves\b/i, [50, 0.5]], [/\bthree[- ]quarters\b/i, [75, 0.75]], [/\btwo[- ]thirds\b/i, [66.7, 67, 66, 0.67]], [/\b(?:a|one)[- ]third\b/i, [33.3, 33, 0.33]], [/\b(?:a|one)[- ]quarter\b/i, [25, 0.25]], [/\b(?:twice as|two times|three times|doubled|tripled|(?:double|triple) the)\b/i, [NaN]], [/\b(?:dozen|dozens)\b/i, [12]], [/\b(?:hundreds|thousands|millions)\b/i, [NaN]]];

export interface Found { said: string; value: number[]; percent: boolean; loose: boolean } // loose: a small word like "one", which is seldom a count

export function numbersIn(text: string): Found[] {
  const out: Found[] = []; let rest = plain(text);
  // 1,234.5 and 1 234 and 1.234,5 and 12-3 (two numbers) and 62.5%
  rest = rest.replace(/(\d{1,3}(?:[,.\u00a0\u202f' ]\d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(\s?(?:%|percent\b|per cent\b|procent\b|prozent\b|por ciento\b))?/gi, (all, n: string, pc?: string) => {
    const one = /[^\d.]\d{3}(?!\d)/.test(n) ? NaN : Number(n.replace(",", ".")), big = Number(n.replace(/[,.\u00a0\u202f' ](?=\d{3}(?!\d))/g, "").replace(",", "."));
    out.push({ said: all.trim(), value: [one, big].filter(x => !Number.isNaN(x)), percent: !!pc, loose: false });
    return " ".repeat(all.length);
  });
  for (const [what, value] of SHARES) rest = rest.replace(new RegExp(what.source, "gi"), all => { out.push({ said: all, value, percent: false, loose: false }); return " ".repeat(all.length); });
  for (const m of rest.matchAll(WORDS)) {
    const n = (m[1] ? TENS.indexOf(m[1].toLowerCase()) * 10 + (m[2] ? ONES.indexOf(m[2].toLowerCase()) : 0) : ONES.indexOf(m[3]!.toLowerCase())) * (m[4] ? { hundred: 100, thousand: 1000, million: 1e6 }[m[4].toLowerCase()]! : 1);
    out.push({ said: m[0], value: [n], percent: /^\s*(percent|per cent)\b/i.test(rest.slice(m.index + m[0].length)), loose: n === 1 });
  }
  return out;
}

// The numbers that PACT itself sent. A number inside a comment is not one of them: a person wrote it, PACT didn't count it.
export function allowed(values: Value[], words: string[]): { value: number; percent: boolean }[] {
  const out = values.flatMap(v => (typeof v.value === "number" ? [{ value: v.value, percent: /%|percent/i.test(v.unit ?? "") }] : typeof v.value === "string" ? numbersIn(v.value).flatMap(f => f.value.map(value => ({ value, percent: f.percent }))) : []));
  return [...out, ...words.flatMap(w => numbersIn(w).flatMap(f => f.value.map(value => ({ value, percent: f.percent }))))];
}
// The same number, or the same number rounded. A percentage must come from a percentage.
const same = (said: number, mine: number) => [0, 1, 2].some(places => { const p = 10 ** places; return Math.abs(said - Math.round(Math.abs(mine) * p) / p) < NEAR; }) || Math.abs(said - Math.abs(mine)) < NEAR;
export const wrongNumbers = (text: string, from: { value: number; percent: boolean }[]): string[] =>
  numbersIn(text).filter(f => !f.loose && !from.some(a => (!f.percent || a.percent) && f.value.some(v => same(v, a.value)))).map(f => f.said);

// Names. Whole words only. A few names are also ordinary words, so those count only with a capital letter.
const ALSO_WORDS = new Set("will mark grace may rose hope faith joy art bill jack rich frank drew pat sue gene dawn summer april june august ray dean chase grant max miles norm rob rusty sandy skip stone wade young long short brown white black green gray day king page price reed wood hill lane park field ford cook baker carter mason hunter parker taylor turner walker ward bishop major".split(" "));
const safe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), edge = (s: string) => `(?<![\\p{L}\\p{N}])${s}(?![\\p{L}\\p{N}])`;
export interface Name { find: RegExp; whole: boolean; capital: boolean } // capital: only counts with a capital letter
// "own": the project's own words. If a word stands there in small letters, such as "person" or "lead", it is an ordinary word here too.
export function nameFinder(people: string[], own = ""): Name[] {
  const ordinary = new Set(own.normalize("NFKC").match(/(?<![\p{L}\p{N}])\p{Ll}[\p{L}]*/gu) ?? []);
  const whole = new Set<string>(), parts = new Set<string>(), words = new Set<string>();
  for (const p of people) {
    const name = p.normalize("NFKC").trim(); if (name.length < 2) continue;
    whole.add(safe(name));
    if (name.includes("@")) continue;
    for (const part of name.split(/[\s,]+/).filter(x => x.replace(/\P{L}/gu, "").length >= 3)) (ALSO_WORDS.has(part.toLowerCase()) || ordinary.has(part.toLowerCase()) ? words : parts).add(safe(part));
  }
  const make = (set: Set<string>, whole: boolean, capital: boolean): Name[] => (set.size ? [{ find: new RegExp(edge(`(?:${[...set].sort((a, b) => b.length - a.length).join("|")})`), "giu"), whole, capital }] : []);
  return [...make(whole, true, false), ...make(parts, false, false), ...make(words, false, true)];
}
const big = (n: string) => /^\p{Lu}/u.test(n);
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu, PHONE = /(?<![\p{L}\d])[+(]?\d[\d\s()./-]{5,}\d(?![\p{L}\d])/gu;
const isPhone = (s: string) => { const n = s.replace(/\D/g, "").length; return !/^\d{4}-\d{2}-\d{2}$/.test(s) && (/^[+0(]/.test(s) ? n >= 7 : n >= 9); };
// What goes out: when in doubt, it is a name.
export function withoutNames(text: string, names: Name[]): string {
  let out = text.normalize("NFKC").replace(EMAIL, "[email]").replace(PHONE, m => (isPhone(m) ? "[phone number]" : m));
  for (const { find, capital } of names) out = out.replace(find, n => (capital && !big(n) ? n : "[name]"));
  return out;
}
// What comes back: part of a name needs its capital letter, because many family names are also ordinary words. "sent": names that were in the facts may stay.
export const hideNames = (text: string, names: Name[], sent: string): string => names.reduce((t, { find, whole }) => t.replace(find, n => (sent.includes(n) || (!whole && !big(n)) ? n : "[name]")), text.normalize("NFKC"));
export const LINK = /\b(?:https?:|www\.)\S+|\]\(/i;
// Letters nobody sees can hide orders or break up a name.
export const visible = (text: string) => text.replace(/[\p{Cf}\p{Co}\p{Cs}]|[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/gu, "");

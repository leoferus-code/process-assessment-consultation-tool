// Checks on what an AI wrote. It should refer to PACT's numbers by a mark, and PACT puts the number in itself.
// Whatever else looks like a number, an amount, a link or an outside source is marked. Finding every wrong number in free text isn't possible, so what isn't proven is said to be unchecked.
export interface Value { name: string; value: number | string | null; unit?: string } // unit: "%", "people", or any other word that belongs behind the number
export type Flag = { is: "number" | "word" | "change" | "outside"; said: string } | { is: "source" | "no-source" | "name" | "link" | "language" };

// Letters nobody sees can hide orders, or break up a name or a number.
export const visible = (text: string) => text.replace(/[\p{Cf}\p{Co}\p{Cs}]|[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/gu, "");
// Digits from any script become 0 to 9.
const plain = (text: string) => text.normalize("NFKC").replace(/\p{Nd}/gu, d => { if (/[0-9]/.test(d)) return d; const c = d.codePointAt(0)!; let n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c - n - 1))) n++; return String(n); });

export const shown = ({ value, unit }: Value): string => (typeof value !== "number" ? String(value ?? "") : unit === "%" ? `${value}%` : unit === "people" ? `${value} ${value === 1 ? "person" : "people"}` : unit ? `${value} ${unit}` : String(value));
const MARK = /[{[(]\s*n\s?(\d+)\s*[}\])]|(?<![\p{L}\p{N}])n(\d+)(?![\p{L}\p{N}])/giu;
// What stands right beside a mark can turn PACT's number into another one, such as "-", "1" or "less than".
const NUMBER = "(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|dozens?|half|double|triple|twice|point)", SIGN = "[-\u2212+±~≈<>≤≥=*×^/#$€£{}]";
const BEFORE = new RegExp(`(?:${SIGN}|\\d[.,]?\\s*|\\b${NUMBER}[\\s-]+|\\b(?:minus|plus|times|(?:less|more|fewer|lower|higher|greater) than|not|never|over|under|above|below|nearly|almost|about|around|roughly|approximately|circa|only|just|at least|at most|up to|every)\\s+(?:the\\s+)?)$`, "i");
const AFTER = new RegExp(`^(?:${SIGN}|[.,]?\\d|\\s+(?:\\d|[-\u2212+±×*/<>=]\\s*\\d|${NUMBER}\\b|(?:times|plus|minus|or (?:more|less|fewer|so)|(?:percentage )?points?)\\b))`, "i");
const JOIN = /^\s*(?:(?:out of|of|in|to|or|by|per|x|times|minus|plus)(?:\s+the)?|[-\u2013\u2014/:x×+])?\s*$/i;
// Puts PACT's own numbers in. "bare" is the same text with a blank at those places, for the search after it.
export function fillIn(text: string, marks: Map<number, Value>): { text: string; bare: string; used: number[]; unknown: string[]; changed: string[] } {
  const used: number[] = [], unknown: string[] = [], changed: string[] = []; let last: { n: number; end: number } | null = null, out = "", bare = "", i = 0;
  for (const m of text.matchAll(MARK)) {
    if (m.index < i) continue;
    const n = Number(m[1] ?? m[2]), v = marks.get(n), before = text.slice(i, m.index); out += before; bare += before; i = m.index + m[0].length;
    if (!v) { unknown.push(m[0]); out += "[?]"; continue; }
    const behind = text.slice(i), near = BEFORE.exec(before)?.[0], after = AFTER.exec(behind)?.[0], between = last ? text.slice(last.end, m.index) : null;
    if (near) changed.push(`${near.trim()} ${shown(v)}`); if (after) changed.push(`${shown(v)} ${after.trim()}`);
    // Two marks together say something new about both. "6 of 8 people" is right only when PACT gave both for the same thing.
    if (last && between !== null && JOIN.test(between)) { const w = marks.get(last.n)! as Value & { from?: string }, whole = /^\s*(?:out of|of|in)\b/i.test(between) && w.unit === "people" && v.unit === "people" && Number(w.value) <= Number(v.value) && w.from !== undefined && w.from === (v as Value & { from?: string }).from; if (!whole) changed.push(`${shown(w)}${between}${shown(v)}`); }
    last = { n, end: i };
    used.push(n); out += shown(v); bare += " ¤ ";
    // The number already brings its unit. A second one behind it is left out.
    const again = v.unit === "%" ? /^\s*(%|percent\b|per cent\b)/i : v.unit === "people" ? /^\s*(people|persons?)\b/i : v.unit ? new RegExp(`^\\s*${v.unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i") : null, twice = again?.exec(text.slice(i));
    if (twice) i += twice[0].length;
  }
  return { text: out + text.slice(i), bare: bare + text.slice(i), used, unknown, changed };
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const WORDS = new RegExp(`\\b(?:(${TENS.slice(2).join("|")})(?:[- ](${ONES.slice(1, 10).join("|")}))?|(${ONES.join("|")}))(?: (hundred|thousand|million))?\\b`, "gi");
// "one" is mostly not a number, as in "one of the reasons" or "this one". It counts in front of people and parts.
const ONE = /^one$/i, COUNTS = /^\s*(?:(?:in|out of)\s|(?:person|people|third|quarter|half|tenth|answer|colleague|participant)\b)/i;
const AMOUNTS = /\b(?:every(?:one|body)|nobody|no[- ]one|none|(?<!\b(?:at|after|above) )all|(?<!\bthe )most|mostly|both|a couple|many|several|(?:a |very )?few|a lot|lots|plenty|numerous|countless|a handful|hardly|barely|scarcely|nearly|almost|some (?:people|of them)|(?:larger|greater|bigger|smaller|large|big|small|good) (?:part|share|number)|majority|minority|almost every\w*|half|halves|halved|thirds?|quarters?|fifths?|tenths?|twice|thrice|double[ds]?|doubling|triple[ds]?|tripling|quadruple[ds]?|\w+fold|dozens?|hundreds|thousands|millions)\b/gi, CHANGES = /\b(?:rose|risen|rising|increas(?:ed|ing)|decreas(?:ed|ing)|grew|grown|growing|fell|fallen|falling|dropped|dropping|declin(?:ed|ing)|improv(?:ed|ing)|worsen(?:ed|ing)|(?:went|gone|going) (?:up|down)|(?:up|down) from|(?:got|gotten|getting|became|becoming) (?:better|worse|higher|lower|more|less)|(?:better|worse|higher|lower|more|less|fewer) than(?! an? )|than (?:before|last)|since|no longer|used to be|(?:lowest|highest)|ever)\b/gi, ROMAN = /(?<!\p{L})[IVXL]{2,}(?!\p{L})/gu;
const PEOPLE = /^\s*(?:people|persons?|respondents?|participants?|colleagues?|employees?|members?|of them)\b/i;

export interface Found { word?: true; said: string; value: number[]; at: number; end: number; percent: boolean; minus: boolean }
export function numbersIn(given: string): Found[] {
  const text = plain(given), out: Found[] = [];
  const rest = text.replace(/(\d{1,3}(?:[,.\u00a0\u202f' ]\d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(\s?(?:%|percent\b|per cent\b))?/gi, (all, n: string, pc: string | undefined, at: number) => {
    const small = /[^\d.]\d{3}(?!\d)/.test(n) ? NaN : Number(n.replace(",", ".")), big = Number(n.replace(/[,.\u00a0\u202f' ](?=\d{3}(?!\d))/g, "").replace(",", "."));
    out.push({ said: all.trim(), value: [small, big].filter(x => !Number.isNaN(x)), at, end: at + all.length, percent: !!pc, minus: /(?:[-\u2212]|minus )$/i.test(text.slice(0, at)) && !/[\p{L}\p{N}]-$/u.test(text.slice(0, at)) }); return " ".repeat(all.length);
  });
  for (const m of rest.matchAll(WORDS)) {
    const after = rest.slice(m.index + m[0].length); if (ONE.test(m[0]) && !COUNTS.test(after)) continue;
    const n = (m[1] ? TENS.indexOf(m[1].toLowerCase()) * 10 + (m[2] ? ONES.indexOf(m[2].toLowerCase()) : 0) : ONES.indexOf(m[3]!.toLowerCase())) * (m[4] ? { hundred: 100, thousand: 1000, million: 1e6 }[m[4].toLowerCase()]! : 1);
    out.push({ word: true, said: m[0], value: [n], at: m.index, end: m.index + m[0].length, percent: /^\s*(?:percent|per cent)\b/i.test(after), minus: /minus $/i.test(rest.slice(0, m.index)) });
  }
  return out.sort((a, b) => a.at - b.at);
}
const same = (said: number, mine: number) => [0, 1, 2].some(places => { const p = 10 ** places; return Math.abs(said - Math.round(mine * p) / p) < 1e-9; });
// For an AI that writes digits instead of marks. The number must be there, and it must be of the same kind: a percentage, people, or something else.
export function unproven(text: string, values: Value[]): string[] {
  const all = numbersIn(text), flat = plain(text), of = (k: "%" | "people" | "other") => values.filter((v): v is Value & { value: number } => typeof v.value === "number" && (v.unit === "%" || v.unit === "people" ? v.unit : "other") === k);
  return all.filter((f, n) => {
    const after = flat.slice(f.end), next = all[n + 1], before = all[n - 1], pair = next && /^\s*(?:of|out of|in|from)(?: the)?\s*$/i.test(flat.slice(f.end, next.at)) && PEOPLE.test(flat.slice(next.end)), second = before && /^\s*(?:of|out of|in|from)(?: the)?\s*$/i.test(flat.slice(before.end, f.at)) && PEOPLE.test(after);
    const kind = f.percent ? "%" : pair || second || PEOPLE.test(after) ? "people" : "other";
    return f.minus || !f.value.some(v => of(kind).some(x => (f.word ? v === x.value : same(v, x.value)))) && !(kind === "other" && values.some(x => typeof x.value === "string" && f.value.some(v => String(v) === x.value)));
  }).map(f => f.said);
}
export const amounts = (text: string): string[] => [AMOUNTS, ROMAN].flatMap(r => [...plain(text).matchAll(r)].map(m => m[0]));

// Something that rose or fell. Nobody measured that, unless a fact says it with the same word.
export const changes = (text: string, facts: string[]): string[] => { const known = facts.join(" ").toLowerCase(); return [...new Set([...text.matchAll(CHANGES)].map(m => m[0]).filter(w => !known.includes(w.toLowerCase())))]; };

// Four or more words in a row that stand the same way in a fact are PACT's own words, or the project's. They need no other proof.
const tokens = (t: string) => [...t.matchAll(/[\p{L}\p{N}]+(?:[.,'’][\p{L}\p{N}]+)*|%/gu)].map(m => ({ w: m[0].toLowerCase(), at: m.index, end: m.index + m[0].length }));
export function withoutQuotes(text: string, facts: string[]): string {
  const mine = tokens(text), theirs = facts.map(f => tokens(f.normalize("NFKC")).map(t => t.w)), blank: [number, number][] = [];
  for (let i = 0; i < mine.length; ) { let best = 0; for (const f of theirs) for (let k = 0; k < f.length; k++) { let n = 0; while (i + n < mine.length && f[k + n] === mine[i + n]!.w) n++; if (n > best && (n >= 4 || (n === f.length && n > 1))) best = n; } if (best) { blank.push([mine[i]!.at, mine[i + best - 1]!.end]); i += best; } else i++; }
  let out = text; for (const [a, b] of blank) out = out.slice(0, a) + " ".repeat(b - a) + out.slice(b); return out;
}
// Words that other languages also have, such as "in", "was" and "a", aren't on this list. PACT knows English number words only. In another language it says that it can't check the words.
const ENGLISH = new Set("the of and to are that it this not what with who they be or by from could may but if more about how there which their them has have do does did said say people answered because should would were had been than your you we ask when why know help doesn don isn low high".split(" "));
export const isEnglish = (text: string): boolean => { const w = text.toLowerCase().match(/\p{L}+/gu) ?? []; return w.length > 0 && w.filter(x => ENGLISH.has(x)).length / w.length >= 0.1; };

// Small words that only other languages have. One of them is enough: then a part of the text isn't English.
const FOREIGN = new Set("nicht und ist das der ein eine einen sind wissen haben wir aber oder kein keine zwei drei viele alle leute que los las una unos por para pero muy todos mucha muchos gente les est pas dans avec mais tous beaucoup personne niet het een zijn maar geen veel mensen iedereen che sono della tutti molti ogni uma não mais muito och inte det att är ikke jeg nie się jest wszyscy bir için değil çok hepsi".split(" "));
export const inEnglish = (text: string): boolean => { const w = text.toLowerCase().match(/\p{L}+/gu) ?? []; return !w.some(x => FOREIGN.has(x) || /[^\P{L}\p{Script=Latin}]/u.test(x)) && text.split(/[.,;:!?()\n\u2013\u2014]+/).every(c => (c.match(/\p{L}+/gu) ?? []).length < 5 || isEnglish(c)) && (w.length < 4 || isEnglish(text)); };

const site = /(?<![\p{L}\p{N}])[\p{L}\p{N}-]{2,}(?:\.[\p{L}\p{N}-]+)*\.[a-z]{2,}(?![\p{L}\p{N}])/u;
export const hasLink = (text: string): boolean => /(?:https?|hxxps?|ftp|mailto|javascript|data):|\/\/|www\.|@[\p{L}\p{N}-]+\.\p{L}+|<\/?[a-z!]|\]\(/iu.test(text) || site.test(text);
// Words that lean on something from outside. They are fine when the facts themselves use them.
const LEANS = /\b(?:according to|guides?|guidelines?|handbooks?|manuals?|stud(?:y|ies)|research(?:ers)?|surveys?|standards?|laws?|regulations?|experts?|literature|statistics|best practices?|benchmarks?|industry|national|international)\b/gi;
export const outside = (text: string, facts: string[]): string[] => { const known = facts.join(" ").toLowerCase(); return [...new Set([...text.matchAll(LEANS)].map(m => m[0]).filter(w => !known.includes(w.toLowerCase())))]; };

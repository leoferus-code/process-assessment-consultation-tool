// A small tool for describing what a file or a record may hold, and saying in plain words what is wrong with it.
// It knows nothing about templates or any subject.

export interface Problem { at: string; message: string }
export type Shape =
  | { is: "text" | "words" | "file" | "number" | "whole" | "yes-no" | "free" }
  | { is: "one-of"; options: string[]; parts?: boolean } // parts: a part of PACT may bring more, each named "<part>:<what>"
  | { is: "list"; of: Shape; most?: number }
  | { is: "map"; of: Shape }
  | { is: "either"; shapes: Shape[] }
  | { is: "group"; fields: Record<string, Shape>; needs: string[] }
  | { is: "by-kind"; kinds: Record<string, Shape> };

const text: Shape = { is: "text" }, words: Shape = { is: "words" }, number: Shape = { is: "number" }, whole: Shape = { is: "whole" }, yes: Shape = { is: "yes-no" }, free: Shape = { is: "free" };
const oneOf = (...options: string[]): Shape => ({ is: "one-of", options }), list = (of: Shape): Shape => ({ is: "list", of }), map = (of: Shape): Shape => ({ is: "map", of }), either = (...shapes: Shape[]): Shape => ({ is: "either", shapes });
// A name that ends in "!" is needed. The rest may be left out.
function group(fields: Record<string, Shape>): Shape {
  const names = Object.keys(fields);
  return { is: "group", fields: Object.fromEntries(names.map(n => [n.replace("!", ""), fields[n]!])), needs: names.filter(n => n.endsWith("!")).map(n => n.slice(0, -1)) };
}
const file: Shape = { is: "file" };
export const PARTS_OWN = /^[a-z0-9]+(-[a-z0-9]+)*:[a-z0-9]+(-[a-z0-9]+)*$/;
export const Shapes = { text, words, file, number, whole, yes, free, oneOf, list, map, either, group };

const ONE: Record<string, string> = { items: "question", rules: "rule", scales: "answer scale", sections: "section", stages: "stage", roles: "role", teams: "team", perspectives: "side", forms: "form", measures: "measure", briefs: "brief", reports: "report", cards: "card", content: "text block", modules: "add-on", options: "choice", scopes: "scope", access: "access line", bands: "score level", tiers: "priority level" };
const isGroup = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nameOf = (v: unknown, n: number) => (isGroup(v) ? String(v.id ?? v.role ?? v.value ?? v.band ?? v.tier ?? n + 1) : String(n + 1));

function closest(wrong: string, known: string[]): string {
  const far = (a: string, b: string) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))); row = next; } return row[b.length]!; };
  const best = known.map(k => [far(wrong.slice(0, 40).toLowerCase(), k.toLowerCase()), k] as const).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= (wrong.length < 4 ? 1 : Math.max(2, Math.floor(wrong.length / 3))) ? ` Did you mean "${best[1]}"?` : "";
}
const KIND = { text: "words", words: "words", file: "a file", number: "a number", whole: "a whole number", "yes-no": "true or false", free: "anything", list: "a list", map: "a group of settings", group: "a group of settings", "by-kind": "a rule" };
const wanted = (s: Shape): string => (s.is === "one-of" ? `one of: ${s.options.join(", ")}` : s.is === "either" ? s.shapes.map(wanted).join(" or ") : KIND[s.is]);
const LONGEST = 20000;
const fits = (s: Shape, v: unknown): boolean => {
  switch (s.is) {
    case "text": return typeof v === "string" && v.length <= LONGEST;
    case "words": return typeof v === "string" && v.length <= LONGEST && v.trim() !== "";
    case "file": return typeof v === "string" && v.trim() !== ""; // a whole file as text, of any length
    case "number": return typeof v === "number" && Number.isFinite(v);
    case "whole": return Number.isInteger(v);
    case "yes-no": return typeof v === "boolean";
    case "one-of": return typeof v === "string" && (s.options.includes(v) || (s.parts === true && PARTS_OWN.test(v)));
    case "list": return Array.isArray(v);
    case "either": return s.shapes.some(x => fits(x, v));
    case "free": return true;
    default: return isGroup(v);
  }
};

// "unknown" problems leave the rest readable. "broken" ones mean the deeper checks can't be trusted yet.
export function checkShape(value: unknown, shape: Shape, path: string[] = [], place = ""): { unknown: Problem[]; broken: Problem[] } {
  const out = { unknown: [] as Problem[], broken: [] as Problem[] }, at = path.join(" > ") || "the file", inside = place ? ` in ${place}` : "";
  const take = (more: typeof out) => { out.unknown.push(...more.unknown); out.broken.push(...more.broken); };
  if (shape.is === "by-kind") {
    if (!isGroup(value)) { out.broken.push({ at, message: `Every rule must be a group of settings. Look${inside || " at the rules"}.` }); return out; }
    const known = typeof value.kind === "string" && Object.hasOwn(shape.kinds, value.kind) ? shape.kinds[value.kind] : undefined;
    if (value.kind !== undefined && !known) { out.unknown.push({ at, message: `PACT doesn't know how to run the rule "${nameOf(value, 0)}". Its kind must be one of: ${Object.keys(shape.kinds).join(", ")}.` }); return out; }
    return checkShape(value, known || group({ "id!": words, "kind!": text }), path, place);
  }
  if (!fits(shape, value)) {
    const last = path.at(-1) ?? "The file", long = (shape.is === "text" || shape.is === "words") && typeof value === "string" && value.length > LONGEST, empty = shape.is === "words" && typeof value === "string";
    out.broken.push({ at, message: path.length ? `"${last}"${inside} ${long ? `is longer than ${LONGEST} letters` : empty ? "is empty" : `must be ${wanted(shape)}`}.` : "The file must be a group of settings." });
    return out;
  }
  if (shape.is === "either") return checkShape(value, shape.shapes.find(s => fits(s, value))!, path, place);
  if (shape.is === "list") (value as unknown[]).forEach((v, i) => { const one = ONE[path.at(-1) ?? ""], name = nameOf(v, i); take(checkShape(v, shape.of, [...path, name], one ? `${one} ${name}` : place)); });
  if (shape.is === "map") for (const [k, v] of Object.entries(value as object)) take(checkShape(v, shape.of, [...path, k], place));
  if (shape.is === "group") {
    const v = value as Record<string, unknown>, names = Object.keys(shape.fields);
    for (const k of Object.keys(v)) {
      if (!Object.hasOwn(shape.fields, k)) out.unknown.push({ at: [...path, k].join(" > "), message: `PACT doesn't recognize the setting "${k}"${inside}.${closest(k, names)}` });
      else take(checkShape(v[k], shape.fields[k]!, [...path, k], place || (path.length ? place : ONE[k] ? "" : k)));
    }
    for (const k of shape.needs) if (!Object.hasOwn(v, k)) out.broken.push({ at: [...path, k].join(" > "), message: `"${k}" is missing${inside}.` });
  }
  return out;
}

// The one way out. Everything that goes to an AI, or to an AI app, is made into its last bytes here, as the very last step. There is no other way to make a "Ready", and nothing else can be sent.
// Here every single text is looked at for the names PACT knows, whatever it is: a question, a title, a label, a task, an error. No kind of text is left out.
import { visible } from "./checks.ts";
import { nameFinder, otherLetters, ownLetters, withoutNames } from "./names.ts";
import type { Name } from "./names.ts";

declare const ready: unique symbol;
export type Ready = string & { readonly [ready]: true };
// What the names are looked up in. "people": the one list of known names of this project. Null: PACT can't make that list right now, and then no text at all leaves. "missing": the parts that saved something of this project and don't answer.
export interface Known { names: boolean; people: string[] | null; missing?: { part: string; here: boolean }[]; roles: string[]; words: string; kit: string[] } // names: the owner allows names. kit: every text of the project file. words: the same as one text. roles: what the roles are called
export const HELD = "[text held back]";
// What PACT itself writes around the facts. A person may be called Mark or Will, and these stay.
const FIELDS = new Set("job facts id what wrote numbers mark name value unit about above answer answered answers average by change closed columns count counts coverage difference due eligible evidence everyone findings firstToTalkAbout fixes gap goal goalReached groups guesses heldBack helped hidden label leftOut level madeUp met missing morePlans mustHave needs next note nothing notShown now official otherTasksOfThisPerson overall paired people percent plan plans progress project projects question questions released rounds rule explain saidByAtLeast says score scores section sections side sides someAreHidden sources splits shown stage state task tasks text themes time timeZone title total unsure version where who why date names".split(" "));
// Ids: PACT's own short ones, a mark for a number, and the long ones nobody can read.
const ID = /^(?:(?:finding|result|source|question|column|task|comment)-\d+|\{n\d+\}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/, JOBS = new Set(["explain", "themes", "ask", "step", "map"]);
// What PACT itself put in the place of something. It is never looked at again.
const DONE = /(\[(?:name|email|phone number|text held back)\])/;

export interface Out { text(said: string): string; bytes(what: unknown): Ready; holds(...said: unknown[]): boolean; held(): number; find: Name[]; sure: boolean; because: Ready } // because: why nothing leaves when it isn't sure
// Only the id of a part is in these sentences: the name of a folder in the program.
const unsure = (missing: { part: string; here: boolean }[]): Ready => { const gone = missing.find(x => !x.here && /^[a-z][a-z\d-]*$/.test(x.part))?.part, name = gone && (gone[0]!.toUpperCase() + gone.slice(1)).replaceAll("-", " "); return (name ? `The part ${name} isn't here, so PACT can't know the names that were typed in it. Put it back, or allow names.` : fixed`PACT can't look for names right now, because a part of it isn't working. So nothing goes to an AI.`) as Ready; };
export function wayOut({ names, people, missing = [], roles, words, kit }: Known): Out {
  const open = names === true, find = nameFinder(people ?? [], words, roles), may = ownLetters(kit, people ?? []), counted = { n: 0 };
  // In other letters than Latin, PACT doesn't know how a name changes. So such a text stays here whole. The project's own words may go, when no known name can be in them.
  const letters = (s: string) => otherLetters(visible(s), may), holds = (...said: unknown[]) => !open && said.some(s => typeof s === "string" && (people === null || letters(s)));
  const text = (s: string): string => {
    const t = visible(s); if (open || !t.trim() || ID.test(t)) return t;
    if (holds(t)) { if (t !== HELD) counted.n++; return HELD; }
    return t.split(DONE).map((x, n) => (n % 2 ? x : withoutNames(x, find))).join("");
  };
  const walk = (v: unknown, key = ""): unknown => {
    if (typeof v === "string") return key === "job" && JOBS.has(v) ? v : text(v);
    if (Array.isArray(v)) return v.map(x => walk(x));
    if (!v || typeof v !== "object") return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) { let name = FIELDS.has(k) ? k : text(k); while (Object.hasOwn(out, name)) name += "'"; out[name] = walk(x, k); }
    return out;
  };
  return { text, holds, find, sure: open || people !== null, because: unsure(missing), held: () => counted.n, bytes: what => (typeof what === "string" ? text(what) : JSON.stringify(walk(what))) as Ready };
}
// A sentence that stands in the program itself. Nothing can be put into it, so no name can be in it.
export const fixed = (said: TemplateStringsArray): Ready => { if (said.length !== 1) throw new Error("Nothing can be put into this sentence."); return said[0] as Ready; };
// Several answers that are ready, as one list. Each project looks for its own names.
export const together = (field: "projects", list: Ready[]): Ready => `{"${field}":[${list.join(",")}]}` as Ready;

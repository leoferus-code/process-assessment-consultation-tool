// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";
import type { Finding, Missing, SourceWarning } from "./finding.ts";

const people = (n: number) => (n === 1 ? "1 person" : `${n} people`), whole = (n: number) => Math.round(n + 1e-9);
// One sentence about what was seen. It never says why.
export function sayOf(f: Finding): string {
  const e = f.evidence;
  if (f.observation) return f.observation;
  if (!e) return f.finding;
  if (f.missing.includes("too-few-to-show")) return `Too few people answered about ${e.section ?? "this question"}, so nothing is shown.`;
  if (e.groups) return `${e.groups[0]!.name} scored ${whole(e.groups[0]!.value)}, and ${e.groups[1]!.name} scored ${whole(e.groups[1]!.value)}. They are ${whole(e.gap ?? 0)} points apart.`;
  if (e.sides) return `${e.sides.map(s => `${s.side} ${s.says ? s.says.toLowerCase() : s.answer ?? "no answer"}`).join(", ")}.${e.gap === null || e.gap === undefined ? " They can't be compared." : e.gap === 0 ? " No difference." : ` ${Math.abs(e.gap)} ${Math.abs(e.gap) === 1 ? "point" : "points"} apart.`}`;
  if (e.section) return `${e.section} scored ${whole(e.value ?? 0)}%.`;
  if (e.met !== undefined) return `${e.met} of ${e.answered} people said so. That is ${whole(e.value ?? 0)}%.`;
  if (e.said) return `The official answer is "${e.said}".`;
  return "The official form shows room to improve here.";
}
export const titleOf = (f: Finding): string => f.evidence?.name ?? f.evidence?.question ?? f.evidence?.section ?? (f.evidence?.groups ? f.evidence.groups.map(g => g.name).join(" and ") : f.about === "words" ? "Written by a person" : f.finding);
// The project's own word for it. Where PACT had to choose one, it is written out.
export const wordFor = (f: Finding): string => ({ "must-have": "a must-have to fix", fix: "something to fix" })[f.finding] ?? f.finding.replaceAll("-", " ");
export type Sign = "written" | "urgent" | "important" | "small" | "note" | "too-little" | "check-first";
export const signOf = (list: Finding[]): Sign => { if (list.some(f => f.about === "words")) return "written"; const found = list.filter(f => f.state === "found"); return found.length ? (["urgent", "important", "small", "note"] as const).find(u => found.some(f => f.urgency === u))! : list.some(f => f.state === "check-first") ? "check-first" : "too-little"; };
export const SIGN: Record<Sign, [kind: "good" | "watch" | "bad" | "none", word: string, means: string]> = { urgent: ["bad", "First", "Talk about this one first."], important: ["watch", "Next", "Needs attention after that."], written: ["none", "Written down", "Somebody saw this."], "check-first": ["watch", "Check first", "May be true. Check it before you act."], small: ["none", "Later", "A small thing."], note: ["good", "Good to know", "Nothing to fix here."], "too-little": ["none", "Not enough to say", "Something is missing."] };
export const ABOUT = { performance: "How it goes", agreement: "How far apart", coverage: "What is missing", words: "" };
// The checks a project may ask for. Another one shows by its own name.
export const CHECK: Record<string, string> = { "group-sizes": "Both groups are large enough to compare", "question-overlap": "Both groups were asked the same questions", scoring: "Both groups were scored in the same way" };
export const MISSING: Record<Missing, string> = {
  count: "The number of people behind this is not known. Find it out before you act on it. The total number of people who took part can't stand in for it.", "more-answers": "Too few people have answered. Collect more answers first.", "other-side": "A rating from the other side is missing.",
  source: "The next step names no source, so it can't go into a plan or a report yet. Add where it comes from.", "check-groups": "Check first: are the groups large enough, did they get the same questions, and are they scored in the same way?", "too-few-to-show": "It opens once more people have answered.",
};
export const WARNING: Record<SourceWarning, string> = { unknown: "This source isn't in the project any more.", "to-check": "Nobody has approved this source yet.", old: "This source is old. Check if it is still right.", "no-date": "This source has no date, so PACT can't tell how old it is." };
export const F = {
  because: "Why it is here:", called: "The project calls this", elsewhere: (n: number, rounds: number) => `${rounds === 1 ? "Another round has" : `${rounds} other rounds have`} ${n} urgent ${n === 1 ? "thing" : "things"}:`, andMore: (n: number) => `, and ${n} more`,
  seen: "What was seen", answered: "How many answered", bothSaid: "What each side said", rule: "The rule that found it", source: "What it rests on", whyShown: "Why PACT shows this", fullRule: "The project's full rule:", others: (n: number) => `Show the other ${n}`, printAll: "Print everything", printShort: "Print the short version", mustSource: "The next step has no source yet.", guess: "Only a guess", guessMore: "Look into it. Nobody knows this yet.", missing: "What is missing", next: "A next step", version: (v: string) => `Questions and rules, version ${v}.`,
  people, unknown: "Not known", one: "1 official form. It speaks for the whole place.", sides: (list: { side: string; answer: unknown }[]) => list.map(s => `${s.side}: ${s.answer ?? "no answer"}`).join(". "), needs: (n: number) => `The rule needs ${n} or more.`, ownRule: "The project's own rule", noSource: "No source",
  none: "Nothing stands out in this round.", noneMore: "That is good to know too. You can still write down what you saw yourself.", all: (n: number) => `Show all ${n}`, fewer: "Show fewer", more: (n: number) => `${n} more on the page.`,
  write: "Write down what you saw", writeMore: "Your words are kept with this round. They need no numbers.", what: "What did you see?", whatHint: "Only what happened. For example: \"Three people looked for the same list.\"", why: "What might explain it?", whyHint: "Optional. PACT shows it as a guess, never as a fact.",
  about: "Which question is it about?", noQuestion: "No question in particular", many: "How many people is this from?", manyHint: "Optional. Only a number.", step: "What could be done next?", from: "Where does this advice come from?", noFrom: "I don't have a source yet", where: "Where in it?", whereHint: "Optional. For example: section 3.",
  save: "Save this", saved: "Saved.", addSource: "Add a source", saveSource: "Save this source", sourceSaved: "The source is added.", noSources: "This project has no sources yet. Someone who can change the project adds them under Build, on the page Set it up.", confirm: "Tick what you have checked. When all of them are ticked, this counts.", noRatings: "PACT's own findings show what one person was rated. Your role may not open that, so only findings in words are here.", drop: "Take it off the list", dropAsk: "It leaves the list. PACT keeps it on file.", dropYes: "Take it off",
  legend: "What the signs mean", closed: "Nothing to see yet. This page fills up when somebody releases the results of a round.",
};
export const pages: Record<string, PageWords> = {
  "discover/findings": {
    tab: "What stands out", what: "What PACT noticed in a round, and how it knows.", do: "Read what was seen. Then decide what to do about it.",
    words: [["First, Next, Later", "How urgent it is. The project decides the order."], ["Only a guess", "Someone's idea about the reason. It isn't a fact."], ["Source", "Where a piece of advice comes from, such as a procedure."]],
    next: ["See what stands out", "Each finding says how it was found."],
  },
};

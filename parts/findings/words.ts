// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";
import type { Finding, Missing, SourceWarning, State } from "./finding.ts";

const people = (n: number) => (n === 1 ? "1 person" : `${n} people`), whole = (n: number) => Math.round(n + 1e-9);
// One sentence about what was seen. It never says why.
export function sayOf(f: Finding): string {
  const e = f.evidence;
  if (f.observation) return f.observation;
  if (!e) return f.finding;
  if (f.missing.includes("too-few-to-show")) return `Too few people answered about ${e.section ?? "this question"}, so nothing is shown.`;
  if (e.groups) return `${e.groups[0]!.name} scored ${whole(e.groups[0]!.value)}, and ${e.groups[1]!.name} scored ${whole(e.groups[1]!.value)}. They are ${whole(e.gap ?? 0)} points apart.`;
  if (e.sides) return f.about === "coverage" ? "One side has no rating here, so the two can't be compared." : f.about === "agreement" ? `The two sides are ${Math.abs(e.gap ?? 0)} apart.` : e.gap === 0 ? "Both sides gave the same rating." : "One of the two ratings needs attention by itself, whatever the other side said.";
  if (e.section) return `${e.section} scored ${whole(e.value ?? 0)}%.`;
  if (e.met !== undefined) return `${e.met} of ${e.answered} people said so. That is ${whole(e.value ?? 0)}%.`;
  return "The official form shows room to improve here.";
}
export const titleOf = (f: Finding): string => f.evidence?.question ?? f.evidence?.section ?? (f.evidence?.groups ? f.evidence.groups.map(g => g.name).join(" and ") : f.about === "words" ? "Written by a person" : f.finding);
// The project's own word for it. Where PACT had to choose one, it is written out.
export const wordFor = (f: Finding): string => ({ "must-have": "a must-have to fix", fix: "something to fix" })[f.finding] ?? f.finding.replaceAll("-", " ");
export const STATE: Record<State, [kind: "good" | "watch" | "none", word: string]> = { found: ["watch", "Stands out"], "too-little": ["none", "Not enough to say"], "check-first": ["none", "Check first"] };
export const ABOUT = { performance: "About how it goes", agreement: "About how far two views are apart", coverage: "About what is missing", words: "In words" };
export const MISSING: Record<Missing, string> = {
  count: "The number of people behind this is not known. Find it out before you act on it. The total number of people who took part can't stand in for it.", "more-answers": "Too few people have answered. Collect more answers first.", "other-side": "A rating from the other side is missing.",
  source: "The next step names no source, so it can't go into a plan or a report yet. Add where it comes from.", "check-groups": "Check first: are the groups large enough, did they get the same questions, and are they scored in the same way?", "too-few-to-show": "It opens once more people have answered.",
};
export const WARNING: Record<SourceWarning, string> = { unknown: "This source isn't in the project any more.", "to-check": "Nobody has approved this source yet.", old: "This source is old. Check if it is still right.", "no-date": "This source has no date, so PACT can't tell how old it is." };
export const F = {
  seen: "What was seen", answered: "How many answered", bothSaid: "What each side said", rule: "The rule that found it", source: "What it rests on", guess: "Only a guess", guessMore: "Look into it. Nobody knows this yet.", missing: "What is missing", next: "A next step", version: (v: string) => `Questions and rules, version ${v}.`,
  people, unknown: "Not known", one: "1 official form. It speaks for the whole place.", sides: (list: { side: string; answer: unknown }[]) => list.map(s => `${s.side}: ${s.answer ?? "no answer"}`).join(". "), needs: (n: number) => `The rule needs ${n} or more.`, ownRule: "The project's own rule", noSource: "No source",
  none: "Nothing stands out in this round.", noneMore: "That is good to know too. You can still write down what you saw yourself.", all: (n: number) => `Show all ${n}`, fewer: "Show fewer", more: (n: number) => `${n} more on the page.`,
  write: "Write down what you saw", writeMore: "Your words are kept with this round. They need no numbers.", what: "What did you see?", whatHint: "Only what happened. For example: \"Three people looked for the same list.\"", why: "What might explain it?", whyHint: "Optional. PACT shows it as a guess, never as a fact.",
  about: "Which question is it about?", noQuestion: "No question in particular", many: "How many people is this from?", manyHint: "Optional. Only a number.", step: "What could be done next?", from: "Where does this advice come from?", noFrom: "I don't have a source yet", where: "Where in it?", whereHint: "Optional. For example: section 3.",
  save: "Save this", saved: "Saved.", addSource: "Add a source", sourceSaved: "The source is added.", noSources: "This project has no sources yet. Someone who can change the project adds them under Build, on the page Set it up.", drop: "Take it off the list", dropAsk: "It leaves the list. PACT keeps it on file.", dropYes: "Take it off",
  reader: "Who is it for?", full: "Everything, with the rules", short: "Only the main points", legend: "What the signs mean", closed: "Findings open once the results of a round are out.",
};
export const pages: Record<string, PageWords> = {
  "discover/findings": {
    tab: "What stands out", what: "What PACT noticed in a round, and how it knows.", do: "Read what was seen. Then decide what to do about it.",
    words: [["Stands out", "A rule of this project found it, with enough answers behind it."], ["Not enough to say", "Something is missing, so PACT doesn't call it a finding."], ["Check first", "It may be true. Something has to be checked before anyone acts on it."], ["Only a guess", "Someone's idea about the reason. It isn't a fact."], ["Source", "Where a piece of advice comes from, such as a procedure."]],
    next: ["See what stands out", "Each finding says how it was found."],
  },
};

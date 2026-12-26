// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";
import type { Level } from "./leaders.ts";
import type { Reason } from "./queue.ts";

export const REASON: Record<Reason, [kind: "bad" | "watch" | "none", word: string, button: string]> = {
  urgent: ["bad", "Urgent answer", "Look at it"], "asked-for-help": ["bad", "Somebody asked for help", "Answer it"], late: ["bad", "Late", "Open the task"], "goal-missed": ["bad", "Goal missed", "Decide what's next"], "check-due": ["watch", "Look again now", "Check if it helped"], decide: ["watch", "Decide what comes next", "Decide"], talk: ["watch", "A talk is waiting", "Open the talk"], release: ["watch", "Everyone has answered", "Release the results"], "no-source": ["watch", "Advice without a source", "Add the source"], draft: ["none", "A draft is waiting", "Read it"], "due-soon": ["none", "Due soon", "Open the task"], "not-sent": ["none", "Not sent yet", "Open it"],
};
export const LEVEL: Record<Level, [step: number, word: string]> = { few: [1, "A few, or nobody"], half: [2, "About half"], most: [3, "Most, or everybody"] };
export const R = {
  none: "Nothing needs you right now", noneMore: "When something is late, missing or waiting for a decision, it shows here.", since: (d: string) => `Since ${d}`, also: "Also:", first: (n: number) => `${n} ${n === 1 ? "thing needs" : "things need"} you`, go: "See what needs you", others: (n: number) => `Show the other ${n}`, fewer: "Show fewer",
  finished: "People with all tasks done", better: "People who got better at something", apart: "Finished work isn't proof. \"Got better\" counts only when the same thing was measured before and after.", why: "Why only words, and why don't they change right away? So nobody can work out what one person did. They move on once a month. People who just got their first task are counted later, together with others.", still: "These words don't change any more. Too few of these people still have tasks, so a change could point at one person.", asOf: (d: string) => `This is how it was on ${d}.`, no: "No totals yet", noMore: "They show once enough people have tasks.",
  repeats: "Requests that keep coming back", repeatsMore: "The same request from several places often points to equipment, a room or a rule, not to a person.", howOften: (n: number, places: string[]) => `${n} people, in ${places.join(", ")}.`,
};
export const pages: Record<string, PageWords> = {
  "act/review": { tab: "What needs you", what: "Everything that waits for you, with the most urgent first.", do: "Start at the top. Each button opens the right page.", words: [["Late", "The date has passed, and the task isn't done."], ["Goal missed", "Somebody looked again, and it didn't reach the goal."], ["Everyone has answered", "The results wait until you release them."], ["Advice without a source", "Nobody can use it until you say where it comes from."]], next: ["See what needs you", "The most urgent comes first."] },
  "discover/leaders": { tab: "How plans go", what: "Two totals about the plans, with no names.", do: "Compare the two. Finished work is not the same as getting better.", words: [["A few, or nobody", "A third of the people, or fewer."], ["About half", "Somewhere in the middle."], ["Most, or everybody", "Two thirds of the people, or more."], ["Got better", "There is proof: the same thing was measured before and after."]], next: ["See how plans go", "Totals, with no names."] },
};

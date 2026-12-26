// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

export const D = {
  totals: { percent: "of all possible points, on average", rating: (max: string) => `is the average rating, on a scale up to ${max}`, leftOut: "Rounds from before the questions or the scoring changed are left out.", all: "Everyone together", by: (b: string) => `By ${b}`, none: "Not enough people yet to show a total safely.", hiddenSplit: "This split is hidden. It could show what one person got.", compare: "Compare two groups", one: "First group", other: "Second group", gap: (a: string, b: string, g: string) => `${a} is ${g} higher than ${b}.`, same: "Both have the same average.", cant: "One of these groups is hidden, so they can't be compared.", moves: "Totals move on several people at a time, so nobody can compare before and after to find one person." },
};
export const pages: Record<string, PageWords> = {
  "discover/totals": { tab: "Totals", what: "The big picture, without names.", do: "Start with the average of everybody. When groups show, look for the lowest one.", words: [["Hidden", "Too few people to show safely."]], next: ["See the totals", "The big picture, without names."] },
};
export const cards: Record<string, string> = { totals: "Totals by group" };

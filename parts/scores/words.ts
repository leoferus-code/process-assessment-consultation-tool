// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const D = {
  results: { official: "Official result", by: (r: string, d: string) => `From the ${r}, ${d}`, none: "No official result", noneMore: "This project counts everyone the same, or that person hasn't answered yet.", fixes: "What to fix first", nothingToFix: "Nothing to fix. Keep checking.", mustHave: "a must-have", sections: "Sections, from the official form", teams: "Roles, from the official form", held: "Held back.", noted: "Also noted.", open: "This round is still open", openMore: "Group results show after it is closed. Otherwise each new form would show what one person said.", all: "Every round", weakest: "Weakest", openMust: (c: number) => `${n(c, "must-have")} open`, change: (p: number, from: string) => `${p > 0 ? "+" : ""}${p} points since ${from}`, changeOther: "The questions changed in between, so compare with care.", sort: "Sort by", sorts: { newest: "Newest first", lowest: "Lowest score first", highest: "Highest score first", name: "Name" } as Record<string, string>, source: (q: string) => `Source: question ${q}`, groupTitle: "Everyone who answered", bySection: "Average by section" },
  forms: (c: number) => n(c, "form"),
  teams: { differ: "Where groups differ", big: "Biggest differences first. Not knowing never counts as disagreement.", none: "The groups mostly agree.", pick: "Which group?", strengths: "Strong in their own work", weak: "Weak in their own work", seen: "Seen differently by others", full: "The full facts", same: "The facts are the same in every report. Only the starting point differs.", joined: "Small groups are shown together, so nobody can be picked out.", sure: "Didn't know", everyone: "Everyone", mixed: "People answered at different stages, so not everybody got the same questions." },
  changeNone: "Change unavailable",
  changeNoneMore: "There is no earlier round to compare with.",
  own: { result: "Your own result", resultMore: "Only you see this page." },
};
export const pages: Record<string, PageWords> = {
  "discover/results": { tab: "Results", what: "See how things are going, and what to fix first.", do: "Read the score, then the list called \"What to fix first\".", words: [["Official result", "The one form that counts as the score. The project says whose."], ["Held back", "The score was high enough, but something important is still missing."], ["Must-have", "Has to be in place, whatever the score."]], next: ["See the results", "Find out how things are going, and what to fix first."] },
  "discover/teams": { tab: "By group", what: "See where groups give different answers, and one report for each group.", do: "Read the biggest differences. Then pick a group.", words: [["Didn't know", "Someone wasn't sure. PACT never counts that as disagreement."], ["Joined groups", "Two small groups shown together, so nobody can be picked out."]], next: ["See each group", "Find the questions where groups give different answers."] },
};
export const cards: Record<string, string> = { official: "Official result", sections: "Scores by section", teams: "Where groups differ most", fixes: "What to fix first", rounds: "Change between rounds" };

// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

export const T = { lead: (m: number) => `A theme shows once at least ${m} people said it. PACT never says exactly how many.`, none: "Nobody has grouped the comments yet.", some: "Some themes are hidden, because too few people said them.", make: "Group the comments", read: "Read the comments and group them", readMore: "You see the words, never who said them. Tick the comments that say the same thing, then name the theme.", name: "Name of the theme", add: "Add this theme", quote: "Show one comment as an example", noQuote: "No example", picked: (c: number) => `${c} picked`, save: "Save the themes", saved: "The themes are saved.", tooFew: "Comments show once enough people have answered and the round is closed.", list: "Your themes", change: "Change the themes" };
export const pages: Record<string, PageWords> = {
  "discover/themes": { tab: "Themes", what: "What people said, grouped by idea.", do: "Read what came up. If you own the project, you can group the comments yourself.", words: [["Theme", "Something several people brought up."], ["Hidden", "Too few people said it."]], next: ["See what people said", "Read the ideas that came up most."] },
};

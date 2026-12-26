// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

export const D = {
  freeze: "Keep this as a report", freezeGo: "Save the report",
  freezeName: "Name of the report",
  frozen: "Saved. It never changes, even when answers or rules do.",
  reports: { none: "No reports are saved yet.", noneMore: "On a results page, choose \"Keep this as a report\".", open: "Open it", made: (d: string) => `Saved ${d}`, back: "All reports", never: "This report never changes. It keeps its numbers, and the rules that were used." },
  cant: "This report can't be shown right now",
  cantMore: "It is still saved, and nothing in it has changed. The part of PACT that draws it is missing or isn't working.",
};
export const pages: Record<string, PageWords> = {
  "discover/reports": { tab: "Saved reports", what: "Results kept exactly as they were on one day.", do: "Open one to read or print it.", words: [["Report", "A page of results that never changes."]] },
};
export const cards: Record<string, string> = {};

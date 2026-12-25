// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

export const D = {
  decide: "What are you trying to decide?",
  everything: "See everything",
  data: "Which data?",
  newest: "The newest finished round",
  compare: "What should we compare?",
  nothing: "Nothing",
  earlier: "The round before",
  groups: "Groups with each other",
  arrange: "Arrange this dashboard",
  up: "Move earlier",
  down: "Move later",
  saved: "The dashboard is saved for everyone.",
  which: "Which dashboard?",
  none: "Nobody has made a dashboard yet. This one is a suggestion.",
  dashboard: "Dashboard",
};
// While the project is being set up, and while somebody arranges the cards.
export const C = {
  lead: "PACT makes a dashboard that fits your project. You can arrange it now, or later on the Dashboard page.",
  start: "Use the suggested one",
  make: "Make another one",
  label: "Its name",
  for: "Who is it for?",
  forAll: "Nobody ticked means everyone who may see results.",
  add: "Add a card",
  size: "Size",
  half: "Half",
  full: "Full width",
  remove: "Remove this dashboard",
  text: "Your text",
  by: "Split by",
};
export const pages: Record<string, PageWords> = {
  "discover/dashboard": { tab: "Dashboard", what: "One page with the results that matter for your decision.", do: "Choose what you are trying to decide. Then read the next step.", words: [["Card", "One result on the page. Cards can be moved."], ["Points apart", "The plain difference between two numbers."]], next: ["Open the dashboard", "See the results that matter for your decision."] },
};
export const cards: Record<string, string> = { summary: "Who answered", note: "Your own text" };

// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

export const D = {
  none: "Nobody has asked for help.",
  noneMore: "Requests show here once both sides have sent their forms.",
  from: (who: string, round: string) => `${who}, ${round}`,
  about: "About the question",
  status: "New status",
  note: "What happened",
  noteHint: "Optional. The person who asked can read it.",
  answer: "Answer this request",
  answerOpen: "Answer this request. What you typed isn't saved yet",
  save: "Save my answer",
  history: "What happened so far",
  now: "Status",
  form: { help: "Ask for help with this", helpKind: "What kind of help?", helpWhat: "What do you need?", helpAdd: "Add this request", helpAdded: "Added. It goes along when you send the form.", requests: "What happened with your requests", status: "Status" },
};
export const pages: Record<string, PageWords> = {
  "act/requests": { tab: "Requests for help", what: "What people asked for while they answered.", do: "Read the newest one, then answer it, so the person knows.", words: [["Request", "Something a person needs, such as equipment or training."], ["Status", "Where the request stands now."]], next: ["Follow up on requests", "See who asked for help, and tell them what happens."] },
};
export const cards: Record<string, string> = { requests: "Requests for help" };

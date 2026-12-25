// Every sentence of this part, in one place, so another language can be added later (D42).
import type { PageWords } from "../../app/src/words.ts";

export const D = {
  next: "Next step",
  flagged: (s: string) => `Start with ${s}`,
  clear: "No section is below your line",
  few: "Not enough answers yet",
  apart: (a: string, b: string, g: number) => `${a} and ${b} are ${g} points apart`,
  agree: "The groups mostly agree",
  notCause: "This doesn't show what caused it.",
};
export const pages: Record<string, PageWords> = {};
export const cards: Record<string, string> = { brief: "A question to decide" };

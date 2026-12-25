// The ways a question can be answered, and what happens when a form is sent.
import { questionsNow } from "./asking.ts";
import { needsFor, questionsFor, scaleOf } from "./template.ts";
import type { Answer, Item, Template } from "./types.ts";

export const ANSWER_TYPES = ["text", "rating", "choice", "many", "number", "date"];
// Six reasons an answer can be missing. They stay apart, and none is ever a zero.
export const MISSING_REASONS = ["not_sure", "skipped", "unanswered", "not_observed", "not_applicable", "hidden"];
export const LONGEST_TEXT = 20000;

// A day that exists. Computers quietly turn 30 February into 2 March, so the day is checked both ways.
export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;

export type AnswerValue = Answer | Answer[];
// A choice such as "not sure" has both: what was picked, and the reason it stands for.
export interface Answered { value: AnswerValue | null; missing: string | null }
export type Given = Record<string, AnswerValue | { missing: string } | null | undefined>;

export function acceptAnswer(kit: Template, item: Item, given: Given[string]): Answered | { problem: string } {
  const no = (why: string) => ({ problem: `Question ${item.id}: ${why}` }), yes = (value: AnswerValue): Answered => ({ value, missing: null });
  if (given === null || given === undefined || given === "") return { value: null, missing: "unanswered" };
  if (typeof given === "object" && !Array.isArray(given)) return ["skipped", "unanswered"].includes(given.missing) ? { value: null, missing: given.missing } : no("this isn't an answer PACT knows.");
  const scale = scaleOf(kit, item);
  if (item.type === "text") return typeof given !== "string" ? no("the answer must be words.") : given.length > LONGEST_TEXT ? no(`the answer is longer than ${LONGEST_TEXT} letters.`) : given.trim() ? yes(given) : { value: null, missing: "unanswered" };
  if (item.type === "number") {
    if (typeof given !== "number" || !Number.isFinite(given)) return no("the answer must be a number.");
    if ((item.min !== undefined && given < item.min) || (item.max !== undefined && given > item.max)) return no(`the number must be ${item.min === undefined ? `${item.max} or less` : item.max === undefined ? `${item.min} or more` : `from ${item.min} to ${item.max}`}.`);
    return yes(given);
  }
  if (item.type === "date") {
    return isDay(given) ? yes(given) : no("the answer must be a real date, such as 2026-12-31.");
  }
  if (!scale) return no("the project doesn't say yet how this is answered.");
  const find = (v: Answer) => scale.options.find(o => o.value === v);
  if (item.type === "many") {
    if (!Array.isArray(given) || new Set(given).size !== given.length || !given.every(find)) return no("pick from the list, each choice once.");
    return given.length ? yes(given) : { value: null, missing: "unanswered" };
  }
  const option = Array.isArray(given) ? undefined : find(given);
  return option ? { value: option.value, missing: option.missing ?? null } : no("this answer isn't one of the choices.");
}

export interface FormSetting { stage?: string; scope?: string; perspective?: string }
// Works out what a form holds once it is sent. Every question gets a line, so nothing disappears quietly.
export function closeForm(kit: Template, form: FormSetting, given: Given, notes: Record<string, string> = {}): { answers: Record<string, Answered>; unanswered: string[]; problems: string[] } {
  const part = new Set(questionsFor(kit, form).map(i => i.id)), asked = new Set(questionsNow(kit, form, given).map(i => i.id)), answers: Record<string, Answered> = {}, unanswered: string[] = [], problems: string[] = [];
  const ids = new Set((kit.items || []).map(i => i.id));
  for (const id of new Set([...Object.keys(given), ...Object.keys(notes)])) if (!ids.has(id)) problems.push(`There is no question ${id}.`);
  for (const item of kit.items || []) {
    if (!asked.has(item.id)) { answers[item.id] = { value: null, missing: "hidden" }; if (!part.has(item.id) && given[item.id] !== undefined && given[item.id] !== null) problems.push(`Question ${item.id} isn't part of this form.`); continue; }
    const answer = acceptAnswer(kit, item, given[item.id]);
    if ("problem" in answer) { problems.push(answer.problem); continue; }
    answers[item.id] = answer;
    if (answer.missing === "unanswered") unanswered.push(item.id);
    if (form.perspective && answer.value !== null && !Array.isArray(answer.value))
      for (const need of needsFor(kit, item, form.perspective, answer.value)) if (need.required && !notes[item.id]?.trim()) problems.push(`Question ${item.id} needs a note: ${need.need}.`);
  }
  return { answers, unanswered, problems };
}

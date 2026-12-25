// The talk about one round: each person's own comment, one shared list of what might explain it, and how each of them sees the end.
// Ratings are never touched here. Nothing in this file even takes one.
import { checkShape, Shapes } from "../../engine/src/index.ts";
import type { Problem, Template } from "../../engine/src/index.ts";

export interface CoachingSettings { separateComments?: boolean; sharedActionPlan?: boolean; guidedQuestions?: string[]; contributingFactors?: string[]; acknowledgment?: { allowContinuedDisagreement?: boolean; explain?: string } }
const { text, words, yes, list, group } = Shapes, SETTINGS = group({ separateComments: yes, sharedActionPlan: yes, guidedQuestions: list(words), contributingFactors: list(words), acknowledgment: group({ allowContinuedDisagreement: yes, explain: text }) });
// A setting it doesn't know is left alone. Projects from before Phase 4 may hold some, because nobody checked them then.
export function settings(value: unknown): Problem[] { return value === undefined || value === null ? [] : checkShape(value, SETTINGS).broken; }
export const settingsOf = (kit: Template): CoachingSettings => { const s = kit.modules?.find(m => m.id === "coaching")?.settings; return s && !settings(s).length ? (s as CoachingSettings) : {}; };

// "accept-differ" is a real choice: I accept this plan, and still see it differently. A project can leave it out.
export const ENDINGS = ["accept", "accept-differ", "not-yet"] as const;
export type Ending = (typeof ENDINGS)[number];
export const endingsFor = (s: CoachingSettings): Ending[] => ENDINGS.filter(e => e !== "accept-differ" || s.acknowledgment?.allowContinuedDisagreement === true);

export interface Comment { who: string; text: string; revision: number }
export interface Factor { text: string; who: string } // a possible cause, and who thought of it. Always a guess.
export interface Said { who: string; ending: Ending; plan: string } // plan: a mark of the plan as it was when they said it
export interface Talk { people: string[]; comments: Comment[]; factors: Factor[]; said: Said[] } // people: the ones this round is about, on both sides
export const LONGEST_COMMENT = 4000, MOST_FACTORS = 30;

// Everyone writes only their own comment. There is no way to name somebody else's.
export function comment(t: Talk, me: string, words: string, revision: number): Talk | { problem: string } | "changed" {
  if (!t.people.includes(me)) return { problem: "Only the people this is about write a comment here." };
  if (words.length > LONGEST_COMMENT) return { problem: `Keep the comment under ${LONGEST_COMMENT} letters.` };
  const mine = t.comments.find(c => c.who === me);
  if ((mine?.revision ?? 0) !== revision) return "changed"; // the same person on two devices
  return { ...t, comments: [...t.comments.filter(c => c.who !== me), { who: me, text: words.trim(), revision: revision + 1 }] };
}
// The list is shared, so both add to it. Taking out is only for what I added myself.
export function factor(t: Talk, me: string, words: string, on: boolean): Talk | { problem: string } {
  const said = words.trim(), there = t.factors.find(f => f.text.toLowerCase() === said.toLowerCase());
  if (!t.people.includes(me)) return { problem: "Only the people this is about change this list." };
  if (!said || said.length > 300) return { problem: "Write what might explain it, in under 300 letters." };
  if (on) return there ? t : t.factors.length >= MOST_FACTORS ? { problem: `This list holds ${MOST_FACTORS} possible causes.` } : { ...t, factors: [...t.factors, { text: said, who: me }] };
  return !there ? t : there.who !== me ? { problem: "Somebody else added this. Only they can take it out." } : { ...t, factors: t.factors.filter(f => f !== there) };
}
export function end(t: Talk, me: string, ending: string, plan: string, s: CoachingSettings): Talk | { problem: string } {
  if (!t.people.includes(me)) return { problem: "Only the people this is about can say how it ended." };
  if (!(endingsFor(s) as string[]).includes(ending)) return { problem: "Choose one of the answers on the page." };
  return { ...t, said: [...t.said.filter(x => x.who !== me), { who: me, ending: ending as Ending, plan }] };
}
export type Standing = "not-talked" | "waiting" | "plan-changed" | "agreed" | "agreed-differ";
// Where the talk stands. A plan that changed after somebody accepted it isn't accepted any more.
export function standing(t: Talk, plan: string): Standing {
  const each = t.people.map(p => t.said.find(s => s.who === p)), yes = each.filter(s => s && s.ending !== "not-yet");
  if (!yes.length || !t.people.length) return "not-talked";
  if (yes.some(s => s!.plan !== plan)) return "plan-changed";
  return yes.length < t.people.length ? "waiting" : yes.some(s => s!.ending === "accept-differ") ? "agreed-differ" : "agreed";
}
// Nothing of the talk opens before the results are out. Not even for those who lead it.
export const isOpen = (round: { released: string | null; stopped?: string | null }): boolean => Boolean(round.released) && !round.stopped;

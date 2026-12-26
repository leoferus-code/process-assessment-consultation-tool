// What each part brings to the break test: filled-in data, and every way to look at it. It stands with the part, in parts/<id>/tests/looks.ts, and the test finds it there by itself.
// An action or a door that nobody looks at makes the test fail. So a new part can't be forgotten.
import { existsSync } from "node:fs";
import type { Template } from "../../engine/src/index.ts";
import type { PartFiles } from "../src/part.ts";
import { allParts } from "../src/parts.ts";

export type Look = [name: string, input: object];
export interface DoorLook { method?: string; path: string; headers?: Record<string, string>; body?: string }
// The world to look at: two projects, and people who may see very different things. "ok" asks as somebody and stops when the answer is no. "door" is the site's own door, for everything else, at "address".
export interface Filled {
  ok(name: string, input: object, cookie?: string): Promise<any>; door(request: Request): Promise<Response>; address: string; people: Record<string, string>; who: { lead: string; climber: string }; // people: the cookie of nobody, stranger, other, climber, lead, farLead, chief, clerk, head and owner
  project: string; done: string; waiting: string; early: string; own: string; half: string; first: string; // two sides: a released round, one with only one side in, one where only the person rated is done. And three forms
  scored: string; closed: string; open: string; keys: string[]; // scores and words: a closed round, an open one, and the keys of two forms
  made: Record<string, any>; // what the "fill" of the parts before gave
}
export interface Looks {
  kit?(t: Template): Template; // what the two projects need for this part, such as permissions for a role, or settings
  fill?(w: Filled): Promise<unknown>; // data, made with the part's own actions. Put the word SECRET in what not everybody may read.
  reads?(w: Filled): Look[]; // every way to look. Everybody tries each of them. Somebody must get an answer with something in it.
  doors?(w: Filled): DoorLook[]; // the same for doors, with a key that works and one that doesn't
  changes?: Record<string, string>; // actions without a log line that only change something, and what they change. Actions with a "note" count as changing by themselves. A door too, such as "POST /diary/new", when it gives something else each time. Nobody compares it then, so the part's own tests must cover it.
  damage?: string[]; // SQL that damages what the part saved
  brings?: string[]; // what it adds to "form.read", by name
  leans?: string[]; // parts it can't work without, beside those in about.ts
  less?: Record<string, string[]>; // an action whose answer may hold less, never anything else, while one of these other parts is broken
  differ?: Record<string, (now: any, was: any, broken: (part: string) => boolean) => boolean>; // for an answer that is put together from other parts: is this change all right while they are broken? Say why. Be as strict as possible: whatever this lets through, the test can't see.
  blur?: Record<string, (body: any) => unknown>; // for an answer that holds something new each time, such as a sealed address: takes out only that, before two answers are compared. Everything else in it is still compared.
  logs?: RegExp[]; // lines that looking at this part adds to a project's log. Written like "no".
  no?: RegExp[]; // sentences of its own that say no, or "too slow", to somebody who asks. They must begin with ^ and end with $, and hold no ".*" or "|" that leaves room for anything else.
}
// Matches the whole sentence and nothing else, whatever was written.
export const strict = (id: string, list: RegExp[] | undefined) => list?.map(r => { if (!/^\^.*\$$/s.test(r.source) || /(^|[^\\])\.[*+{]|\|/.test(r.source) || r.flags) throw new Error(`parts/${id}/tests/looks.ts: ${r} leaves too much room. Begin with ^, end with $, and leave out ".*", ".+", "|" and flags`); return r; });
export async function looksOf(files: PartFiles): Promise<Record<string, Looks>> {
  const out: Record<string, Looks> = {};
  for (const id of Object.keys(files.about)) { const at = new URL(Object.hasOwn(allParts.about, id) ? `../../parts/${id}/tests/looks.ts` : `./example/${id}/looks.ts`, import.meta.url); if (!existsSync(at)) continue; const l = ((await import(at.href)) as { default: Looks }).default; strict(id, l.no); strict(id, l.logs); out[id] = l; }
  return out;
}

// Reads a survey somebody already uses, and suggests how to set it up. Fixed rules only, no AI. Every suggestion says why, and how sure it is.
import * as E from "./edit.ts";
import type { Kind } from "./edit.ts";
import type { Lines } from "./upload.ts";
import type { Template } from "../../engine/src/index.ts";
import { W } from "./words.ts";

const S = W.build.survey;
export interface Suggestion { id: string; about: number; what: "kind" | "section" | "twice"; label: string; kind?: Kind; ready?: string; why: string; sure: boolean; options: [string, string][]; value: string }
const YES = /^(do|does|did|is|are|was|were|can|could|have|has|had|will|would|should)\b/i, WORDS = /^(what|why|how|which|who|where|when|describe|tell|explain|list|name|please|anything|any other)\b/i;
const OPTIONS: [string, string][] = [["text", W.build.ask.kinds.text!], ["yes-partly-no", E.READY["yes-partly-no"]!.label], ["yes-no", E.READY["yes-no"]!.label], ["good-to-poor", E.READY["good-to-poor"]!.label], ["one-to-four", E.READY["one-to-four"]!.label], ["agree", E.READY.agree!.label], ["number", W.build.ask.kinds.number!], ["date", W.build.ask.kinds.date!]];

export function suggest(lines: Lines["list"]): Suggestion[] {
  const out: Suggestion[] = [], seen = new Set<string>();
  lines.forEach((l, n) => {
    const key = l.text.toLowerCase();
    if (seen.has(key)) { out.push({ id: `twice-${n}`, about: n, what: "twice", label: S.twice(l.text), why: S.whyTwice, sure: true, options: [], value: "yes" }); return; }
    seen.add(key);
    if (l.why === "heading" || (l.why === "notQuestion" && (l.text.endsWith(":") || (l.text.split(/\s+/).length <= 4 && !/[.!]$/.test(l.text))))) { out.push({ id: `section-${n}`, about: n, what: "section", label: S.section(l.text.replace(/:$/, "")), why: S.whyHeading, sure: false, options: [], value: "yes" }); return; }
    const [value, why, sure] = l.kind ? [l.yes ? "yes-partly-no" : l.kind === "scale" ? "good-to-poor" : l.kind === "many" ? "text" : l.kind, S.whyKind, true] as const : WORDS.test(l.text) ? ["text", S.whyWords, false] as const : YES.test(l.text) ? ["yes-partly-no", S.whyChoice, false] as const : l.text.endsWith("?") ? ["text", S.whyDefault, false] as const : ["agree", S.whyDefault, false] as const;
    out.push({ id: `kind-${n}`, about: n, what: "kind", label: S.how(l.text), why, sure, options: OPTIONS, value });
  });
  return out;
}
export interface Picks { [id: string]: { said: "yes" | "no" | "fixed"; value: string } }
export interface Told { decision: string; people: string; success: string; who: E.Who | ""; again: "yes" | "no" | ""; scores: "yes" | "no" | "" }
// Puts what was accepted into the project. The wording is never touched. What was rejected is listed, so nothing disappears quietly.
export function apply(t: Template, lines: Lines["list"], list: Suggestion[], picks: Picks, told: Told): { template: Template; unresolved: string[] } {
  let out = t, section: string | undefined; const unresolved: string[] = [];
  lines.forEach((l, n) => {
    const s = list.find(x => x.about === n), pick = s && picks[s.id], yes = pick && pick.said !== "no";
    if (s?.what === "twice" && yes) return;
    if (s?.what === "section") { if (yes) { out = E.addSection(out, l.text.replace(/:$/, "")); section = out.sections!.at(-1)!.id; } else unresolved.push(l.text); return; }
    const value = s?.what === "kind" && yes ? pick.value : ""; let kind: Kind = "text", scale: string | undefined;
    if (value in E.READY) { [out, scale] = E.useScale(out, value); kind = "scale"; } else if (value) kind = value as Kind; else unresolved.push(l.text);
    out = E.addQuestions(out, [{ text: l.text, kind, ...(scale ? { scale } : {}), ...(section ? { section } : {}) }]);
  });
  const old = (out.identity ?? {}) as Record<string, unknown>; if (told.decision.trim() && !old.purpose) out = { ...out, identity: { ...old, purpose: told.decision.trim() } };
  if (told.again) out = E.setCollection(out, { rounds: { modes: [told.again === "yes" ? "recurring" : "one-time"] } });
  if (told.who === "open" || told.who === "nobody-named") out = E.setWho(out, told.who, []); else if (told.who) unresolved.push(W.build.steps.audience!);
  if (told.scores === "yes" && out.scales?.some(s => s.options.some(o => o.points !== undefined))) out = E.setScored(out, true);
  return { template: out, unresolved };
}

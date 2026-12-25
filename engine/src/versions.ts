// What changed between two versions of a template, and whether results can still be compared.
// Anything not known to be only wording counts as a change of meaning. That is the safe side.
import { scaleOf } from "./template.ts";
import type { Item, Template } from "./types.ts";

export interface Change { at: string; kind: "wording" | "meaning"; was: unknown; now: unknown }
const WORDS_ONLY = new Set(["schema", "version", "status", "note", "identity", "terms", "content", "actions", "modules", "forms", "sources", "layouts"]);
const WORDING = new Set(["text", "title", "label", "name", "meaning", "explain", "status", "note", "sees", "fix", "direction", "evidencePrompt", "column", "people", "work", "nextStep", "order", "countsAs", "minGroupStatus", "scopeMapStatus", "replaces"]);
const WORDING_GROUPS = new Set(["textAt", "fixAt", "anchors"]);

function flatten(value: unknown, path: string[], out: Map<string, unknown>): Map<string, unknown> {
  if (Array.isArray(value) && value.every(v => v && typeof v === "object" && "id" in v)) value.forEach(v => flatten(v, [...path, String((v as Item).id)], out.set([...path, String((v as Item).id)].join(" > "), "present")));
  else if (value && typeof value === "object" && !Array.isArray(value)) for (const [k, v] of Object.entries(value)) flatten(v, [...path, k], out);
  else out.set(path.join(" > "), JSON.stringify(value));
  return out;
}
export function whatChanged(before: Template, after: Template): Change[] {
  const a = flatten(before, [], new Map()), b = flatten(after, [], new Map()), out: Change[] = [];
  for (const at of new Set([...a.keys(), ...b.keys()])) {
    if (a.get(at) === b.get(at) || at === "version" || at === "schema") continue;
    const path = at.split(" > "), last = path.at(-1)!, both = a.has(at) && b.has(at);
    // Two wordings of one thing are wording. Something added or taken away is only wording in the parts that are words anyway.
    const words = WORDS_ONLY.has(path[0]!) || WORDING_GROUPS.has(path.at(-2) ?? "") || (WORDING.has(last) && (both || last !== "text"));
    out.push({ at, kind: words && !(path[0] === "items" && last === "order") ? "wording" : "meaning", was: a.get(at) ?? null, now: b.get(at) ?? null });
  }
  return out;
}

const parts = (v: string) => v.split(".").map(Number);
const newer = (a: string, b: string) => { const x = parts(a), y = parts(b), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i]! > y[i]!; };
// Says why a new version can't be used yet. An empty list means it can.
export function checkNewVersion(before: Template, after: Template, wordingConfirmed = false): string[] {
  const out: string[] = [], changes = whatChanged(before, after), meaning = changes.some(c => c.kind === "meaning");
  if (before.id !== after.id) out.push(`This is a different template: "${after.id}", not "${before.id}".`);
  if (!newer(after.version, before.version)) out.push(`The new version must be higher than ${before.version}.`);
  else if (meaning && parts(after.version)[0] === parts(before.version)[0] && parts(after.version)[1] === parts(before.version)[1]) out.push("This changes what results mean, so the first or second number of the version must go up.");
  // Only a person can say whether new words still ask the same thing.
  const reworded = changes.filter(c => c.kind === "wording" && c.at.startsWith("items > ") && /(^| > )(text|title)$|textAt/.test(c.at));
  if (reworded.length && !meaning && !wordingConfirmed) out.push(`Please confirm that the new words still ask the same thing: ${[...new Set(reworded.map(c => c.at.split(" > ")[1]))].join(", ")}.`);
  return out;
}

// Two rounds with different versions are compared only on the questions both ask in the same way. The rest are listed apart.
// How a question is answered. Two questions with the same text here can be compared for one person.
export const answeredHow = (kit: Template, i: Item): string => JSON.stringify([i.type ?? null, i.unit ?? null, i.min ?? null, i.max ?? null, scaleOf(kit, i)?.options.map(o => [o.value, o.points ?? null, o.missing ?? null]) ?? null]);
export function sharedQuestions(before: Template, after: Template): { shared: string[]; apart: string[] } {
  const how = (kit: Template, i: Item) => `${answeredHow(kit, i)} ${JSON.stringify(i.askWhen ?? null)}`; // asked of other people is another group
  const a = new Map((before.items || []).map(i => [i.id, how(before, i)])), b = new Map((after.items || []).map(i => [i.id, how(after, i)]));
  const shared = [...a.keys()].filter(id => a.get(id) === b.get(id));
  return { shared, apart: [...new Set([...a.keys(), ...b.keys()])].filter(id => !shared.includes(id)) };
}

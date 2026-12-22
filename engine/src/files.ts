// Handing a template to someone else, and reading one made for an older PACT.
import { checkTemplate } from "./check.ts";
import type { Problem } from "./shapes.ts";
import type { Template } from "./types.ts";

// A template holds questions and rules, never answers. This looks for what a person may have typed into it by accident.
const LOOK: [RegExp, string][] = [
  [/[\p{L}\p{N}._%+-]{1,64}@[\p{L}\p{N}.-]{1,253}\.\p{L}{2,24}/u, "an email address"],
  [/(?:\+|\b00)\d[\d ().-]{7,20}\d|\(\d{3}\)\s?\d{3}[-. ]\d{4}|\b\d{3}[-.]\d{3}[-.]\d{4}\b/, "a phone number"],
  [/\b(?:docs|drive)\.google\.com\/|\b(?:sharepoint|dropbox)\.com\//i, "a link to a private file"],
  [/[A-Za-z]:\\Users\\|\/(?:home|Users)\/\w+/, "a folder on someone's computer"],
];
export const SECRET_NAME = /pass(word|phrase)|secret|token|api.?key|credential|private.?key/i;
const SECRET_VALUE = /\b(?:sk|pk|ghp|gho|xox[abp]|AKIA)[-_A-Za-z0-9]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[\w-]{15,2000}\.[\w-]{15,2000}\./;

function everyText(value: unknown, at: string[], visit: (at: string[], text: string, name: string) => void): void {
  if (typeof value === "string") visit(at, value, at.at(-1) ?? "");
  else if (Array.isArray(value)) value.forEach((v, i) => everyText(v, [...at, String((v as { id?: string } | null)?.id ?? i + 1)], visit));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) { if (LOOK.some(([re]) => re.test(k)) || SECRET_VALUE.test(k)) visit([...at, k], k, ""); everyText(v, [...at, k], visit); }
}
// "refused" must be taken out first. "look" is for a person to decide.
export function shareTemplate(kit: Template): { file: string | null; refused: Problem[]; look: Problem[] } {
  const refused: Problem[] = checkTemplate(kit), look: Problem[] = [];
  everyText(kit, [], (path, text, name) => {
    const at = path.join(" > ");
    if (SECRET_VALUE.test(text) || (path[0] === "modules" && SECRET_NAME.test(name))) refused.push({ at, message: `This looks like a password or a key, at ${at}. Take it out before you share the template.` });
    for (const [re, what] of LOOK) if (re.test(text)) look.push({ at, message: `There is ${what} at ${at}. Is it meant to be shared?` });
  });
  return { file: refused.length ? null : JSON.stringify(kit, null, 2) + "\n", refused, look };
}

// ---------- Older files ----------
// Nothing is guessed. What an older file didn't say stays closed, and is listed for the owner.
export function bringUpToDate(input: unknown): { template: unknown; changes: string[] } {
  const old = input as Record<string, any> | null, changes: string[] = [];
  if (!old || typeof old !== "object" || old.schema !== "pact-template/0.2-draft") return { template: input, changes };
  const t = JSON.parse(JSON.stringify(old));
  t.schema = "pact-template/0.3";
  if (Array.isArray(t.privacy?.access)) for (const a of t.privacy.access) if (a && typeof a === "object" && a.may === undefined) { a.may = ["fill-form"]; changes.push(`The role "${a.role}" can only fill in its own form for now. The older file described the rest in words: "${a.sees ?? ""}" Choose what this role may see.`); }
  if (Array.isArray(t.reports)) for (const r of t.reports) if (Array.isArray(r?.cards) && r.cards.some((c: unknown) => typeof c === "string")) { changes.push(`The task list "${r.id}" had cards that didn't say what they count: ${r.cards.filter((c: unknown) => typeof c === "string").join(", ")}. Add them again.`); r.cards = r.cards.filter((c: unknown) => typeof c !== "string"); }
  if (Array.isArray(t.reports)) t.reports = t.reports.filter((r: { type?: string; cards?: unknown[] }) => !(r?.type === "work-queue" && !r.cards?.length));
  if (Array.isArray(t.modules)) for (const m of t.modules) if (m && typeof m === "object" && m.type === undefined && m.version === undefined) { if (m.id === "coaching-workspace") m.id = "coaching"; else m.type = "add-on"; }
  return { template: t, changes };
}

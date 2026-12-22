// The ready-made parts of a project, and add-ons from somewhere else.
// A part is on when the project has what it needs. So a project made before a part existed never gets it by surprise.
import { checkTemplate } from "./check.ts";
import { PARTS } from "./parts.ts";
import { checkShape, Shapes } from "./shapes.ts";
import { MEASURE, RULES } from "./shape.ts";
import type { Shape } from "./shapes.ts";
import type { Problem } from "./shapes.ts";
import type { Rule, Template } from "./types.ts";

export function partOn(kit: Template, id: string): boolean {
  const part = Object.hasOwn(PARTS, id) ? PARTS[id] : undefined;
  if (!part) throw new Error(`Unknown part "${id}"`);
  return kit.modules?.find(m => m.id === id)?.enabled !== false && part.has(kit) && part.parts.every(p => partOn(kit, p));
}
// What the owner sees before switching something on or off.
export function partList(kit: Template) {
  return Object.entries(PARTS).map(([id, p]) => ({ id, name: p.name, on: partOn(kit, id), ready: p.has(kit) && p.parts.every(x => partOn(kit, x)), needs: p.needs, shows: p.shows, may: p.may, alsoOff: Object.entries(PARTS).filter(([, o]) => o.parts.includes(id)).map(([o]) => o), undo: "Switch it back on. Nothing is deleted, and old reports still open." }));
}

// ---------- Add-ons ----------
// An add-on is only data: more measures, rules, briefs, reports or words. It can't hold a program, so there is nothing in it to run.
const { text, words, free, list, group } = Shapes;
export const ADD_ON_FORMAT = "pact-add-on/0.1";
const MAY_ADD = ["measures", "rules", "briefs", "reports", "content"] as const;
export const NEVER = ["Read or send answers, comments or names", "Change a question, a role, or who may see what", "Choose whose form is official", "Run a program, or reach the internet"];
export interface AddOn {
  schema: string; id: string; name: string; version: string; does: string; worksWith: { from: string; before: string };
  needs?: string[]; settings?: Record<string, unknown>; outputs: string[]; tests: string[]; undo: string; adds: Partial<Record<(typeof MAY_ADD)[number], { id: string }[]>>;
}
const ADD_ON: Shape = group({
  "schema!": text, "id!": words, "name!": words, "version!": text, "does!": words, "worksWith!": group({ "from!": text, "before!": text }), needs: list(words), settings: free, "outputs!": list(words), "tests!": list(words), "undo!": words,
  "adds!": group({ measures: list(MEASURE), rules: list({ is: "by-kind", kinds: RULES }), briefs: list(free), reports: list(free), content: list(free) }),
});
const number = (v: string) => { const [a = 0, b = 0, c = 0] = v.split(".").map(Number); return a * 1e6 + b * 1e3 + c; };
const VERSION = /^\d+\.\d+\.\d+$/;

export function checkAddOn(input: unknown, engine: string): Problem[] {
  const { unknown, broken } = checkShape(input, ADD_ON), out = [...unknown, ...broken];
  if (out.length) return out;
  const a = input as AddOn, say = (at: string, message: string) => { out.push({ at, message }); };
  if (a.schema !== ADD_ON_FORMAT) say("schema", `This version of PACT reads ${ADD_ON_FORMAT}.`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id) || Object.hasOwn(PARTS, a.id)) say("id", `The add-on can't use the id "${a.id}".`);
  if (![a.version, a.worksWith.from, a.worksWith.before].every(v => VERSION.test(v))) say("version", "Every version must look like 1.0.0.");
  else if (number(engine) < number(a.worksWith.from) || number(engine) >= number(a.worksWith.before)) say("worksWith", `This add-on works with PACT ${a.worksWith.from} up to, but not including, ${a.worksWith.before}. This copy has ${engine}.`);
  if (!a.tests.length) say("tests", "This add-on doesn't say how it was tested.");
  if (!MAY_ADD.some(k => a.adds[k]?.length)) say("adds", "This add-on adds nothing.");
  for (const p of a.needs || []) if (!Object.hasOwn(PARTS, p)) say("needs", `This add-on needs "${p}", which PACT doesn't have.`);
  if (((a.adds.rules || []) as Rule[]).some(r => r.kind === "select")) say("adds > rules", "An add-on can't choose whose form is official.");
  return out;
}
const nextMinor = (v: string) => { const [a = 0, b = 0] = v.split(".").map(Number); return `${a}.${b + 1}.0`; };
const mine = (id: string) => (x: { id: string }) => x.id.startsWith(`${id}:`);

// Gives a new version of the project. Nothing changes until the owner publishes it. Everything the add-on brings carries its name, so it can be taken out whole.
export function withAddOn(kit: Template, input: unknown, engine: string): { template: Template; problems: Problem[] } {
  const problems = checkAddOn(input, engine);
  if (problems.length) return { template: kit, problems };
  const a = input as AddOn, base = withoutAddOn(kit, a.id), missing = (a.needs || []).filter(p => !partOn(kit, p));
  if (missing.length) return { template: kit, problems: missing.map(p => ({ at: "needs", message: `This add-on needs "${PARTS[p]!.name}", which is off in this project.` })) };
  const template: Template = { ...base, version: nextMinor(kit.version), modules: [...(base.modules || []), { id: a.id, type: "add-on", version: a.version, enabled: true, ...(a.settings ? { settings: a.settings } : {}) }] };
  for (const k of MAY_ADD) if (a.adds[k]?.length) (template as Record<string, unknown>)[k] = [...((base[k] as { id: string }[]) || []), ...a.adds[k]!.map(x => ({ ...x, id: `${a.id}:${x?.id}` }))];
  return { template, problems: checkTemplate(template) };
}
export function withoutAddOn(kit: Template, id: string): Template {
  const out: Template = { ...kit, version: nextMinor(kit.version) };
  for (const k of MAY_ADD) if (Array.isArray(kit[k])) (out as Record<string, unknown>)[k] = (kit[k] as { id: string }[]).filter(x => !mine(id)(x));
  if (kit.modules) out.modules = kit.modules.filter(m => m.id !== id);
  return out;
}

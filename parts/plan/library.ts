// Ready-made tasks. They are data in the project: modules > plan > settings. Nothing here knows a subject.
import { checkShape, Shapes } from "../../engine/src/index.ts";
import type { Item, Problem, Template } from "../../engine/src/index.ts";
import { circle, PRIORITIES } from "./plan.ts";
import type { Goal, OwnField, TaskFields } from "./plan.ts";
import { isPreset, momentFor, PRESETS, UNITS } from "./time.ts";
import type { Preset, Unit } from "./time.ts";

export interface Ready { id: string; text: string; set?: string; goal?: Goal; after?: { amount: number; unit: Unit }; priority?: string; needs?: string[]; source?: string; items?: string[] }
export interface PlanSettings { library?: Ready[]; presets?: Preset[]; events?: { id: string; label: string }[]; fields?: OwnField[] }

const { text, words, whole, yes, oneOf, list, group } = Shapes, amount = { "amount!": whole, "unit!": oneOf(...UNITS) };
export const SETTINGS = group({
  library: list(group({ "id!": words, "text!": words, set: words, goal: group({ text, met: whole, of: whole, better: oneOf("higher", "lower") }), after: group(amount), priority: oneOf(...PRIORITIES), needs: list(words), source: words, items: list(words) })),
  presets: list(group({ "id!": words, "steps!": list(whole), "unit!": oneOf(...UNITS) })), events: list(group({ "id!": words, "label!": words })), fields: list(group({ "id!": words, "label!": words, forOwner: yes })),
});
// Problems with the settings, in plain words. An empty list means they can be used.
export function settings(value: unknown, kit: Template): Problem[] {
  if (value === undefined || value === null) return [];
  const { unknown, broken } = checkShape(value, SETTINGS), out = [...unknown, ...broken], say = (at: string, message: string) => { out.push({ at, message }); };
  if (out.length) return out;
  const s = value as PlanSettings, ids = new Set((s.library ?? []).map(r => r.id)), items = new Set((kit.items ?? []).map(i => i.id)), sources = new Set((kit.sources ?? []).map(x => x.id));
  for (const [name, entries] of Object.entries(value as Record<string, { id: string }[]>)) { const seen = new Set<string>(); for (const e of entries) { if (seen.has(e.id)) say(name, `Two entries have the id "${e.id}".`); seen.add(e.id); } }
  for (const r of s.library ?? []) {
    const at = `library > ${r.id}`;
    for (const n of r.needs ?? []) if (!ids.has(n)) say(at, `This task waits for "${n}", which isn't in the list.`);
    for (const i of r.items ?? []) if (!items.has(i)) say(at, `This task names the question "${i}", which this project doesn't have.`);
    if (r.source && !sources.has(r.source)) say(at, `This task names the source "${r.source}", which this project doesn't have.`);
    if (r.after) { const m = momentFor({ after: { event: "x", ...r.after } }, [{ id: "x", label: "The start", day: "2026-01-01", time: "09:00" }], "UTC"); if ("problem" in m) say(at, m.problem); }
    if (r.goal && (r.goal.met !== undefined || r.goal.of !== undefined) && !(r.goal.of! > 0 && r.goal.met! >= 0 && r.goal.met! <= r.goal.of!)) say(at, "A goal in numbers needs both parts, such as 4 of 4.");
  }
  if (circle(s.library ?? []).length) say("library", `These tasks wait for each other, so none of them could start: ${circle(s.library!).join(", ")}.`);
  for (const p of s.presets ?? []) if (![p].some(isPreset)) say(`presets > ${p.id}`, "A schedule needs at least one step, and every step a whole number that isn't too large.");
  return out;
}
export const settingsOf = (kit: Template): PlanSettings => { const s = kit.modules?.find(m => m.id === "plan")?.settings; return s && !settings(s, kit).length ? (s as PlanSettings) : {}; };
// The project's own schedules, or the three PACT brings. One that can't be read is left out.
export function presetsOf(kit: Template): Preset[] {
  const own = settingsOf(kit).presets ?? (kit.actions as { example?: { presets?: { id: string; steps: (number | string)[]; unit: string }[] } } | undefined)?.example?.presets?.map(p => ({ ...p, steps: Array.isArray(p.steps) ? p.steps.map(Number) : [] })), sound = (own ?? []).filter(isPreset);
  return sound.length ? sound : PRESETS;
}
// The ready-made tasks, and the fixes the project already has for its questions. Those that fit the question come first.
export function libraryFor(kit: Template, item?: string): Ready[] {
  const fixes = (kit.items ?? []).filter((i: Item) => typeof i.fix === "string" && i.fix.trim()).map((i): Ready => ({ id: `fix:${i.id}`, text: i.fix!, items: [i.id], ...(i.mustHave ? { priority: "high" } : {}) })), all = [...(settingsOf(kit).library ?? []), ...fixes];
  return item === undefined ? all : [...all.filter(r => r.items?.includes(item)), ...all.filter(r => !r.items?.includes(item))];
}
// Puts one or more ready-made tasks into a plan. What waits for a task that isn't picked no longer waits.
export function pick(ready: Ready[], ids: string[], { event, order, newId, findings }: { event?: string; order: number; newId(): string; findings?: string[] }): (TaskFields & { id: string })[] {
  const chosen = ready.filter(r => ids.includes(r.id)), fresh = new Map(chosen.map(r => [r.id, newId()]));
  return chosen.map((r, n) => ({
    id: fresh.get(r.id)!, text: r.text, status: "open", order: order + n + 1, origin: { from: "library", ref: r.id }, ...(r.goal ? { goal: r.goal } : {}), ...(r.priority ? { priority: r.priority } : {}), ...(findings?.length ? { findings } : {}),
    ...(r.after && event ? { when: { after: { event, ...r.after } } } : {}), ...(r.needs?.some(x => fresh.has(x)) ? { needs: r.needs.flatMap(x => fresh.get(x) ?? []) } : {}),
  }));
}

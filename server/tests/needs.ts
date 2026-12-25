// A folder in parts/ may be taken out. Then the tests that use that part are skipped, and say so. All the others must still pass.
// Try it: node tools/without.mjs <part>
import { ABOUTS } from "../../parts/list.about.ts";

const OF: Record<string, string> = { "form.help": "requests", "result.own": "scores", comparison: "two-sides", overview: "two-sides", between: "two-sides", history: "two-sides", scores: "scores", official: "scores", teams: "scores", totals: "totals", comments: "themes", themes: "themes", request: "requests", report: "reports", coaching: "coaching two-sides", findings: "findings", plan: "plan", calendar: "calendar plan", followup: "followup plan", review: "review", ai: "ai", layout: "dashboard" };
export const has = (part: string): boolean => Object.hasOwn(ABOUTS, part);
// The part an action needs, if that part isn't here.
export const gone = (name: string, input?: unknown): string | null => { const look = (k: string) => (Object.hasOwn(OF, k) ? OF[k] : undefined), said = name === "parts.switch" ? (input as { part?: string } | null)?.part : undefined, part = look(name) ?? look(name.split(".")[0]!) ?? (said && Object.values(OF).some(v => v.split(" ").includes(said)) ? said : undefined); return part?.split(" ").find(p => !has(p)) ?? null; };
export class PartGone extends Error { constructor(part: string) { super(`This test needs the part "${part}", which isn't here.`); this.name = "PartGone"; } }
export const whenHere = (...parts: string[]) => { const missing = parts.filter(p => !has(p)); return missing.length ? { skip: `It needs the part ${missing.join(" and ")}.` } : {}; };
// At the start of a test that needs a part without asking it for anything.
export const need = (...parts: string[]): void => { for (const p of parts) if (!has(p)) throw new PartGone(p); };

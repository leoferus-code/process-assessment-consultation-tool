// The ready-made parts, as a list. Each says what it needs before it can be on.
import type { Template } from "./types.ts";

export interface Part { name: string; needs: string; shows: string; may: string[]; parts: string[]; has(kit: Template): boolean }
const band = (kit: Template) => (kit.rules || []).some(r => r.kind === "band" && r.enabled !== false && (r.appliesTo || []).includes("overall"));
const official = (kit: Template) => (kit.rules || []).some(r => r.kind === "select" && r.enabled !== false);

export const PARTS: Record<string, Part> = {
  "scores": { name: "Scores", needs: "A rule with score levels, and weights on the sections", shows: "Scores, levels, fixes and team reports", may: ["own-result", "team-reports"], parts: [], has: band },
  "two-sides": { name: "Two sides", needs: "Two sides to compare", shows: "Both views side by side, and what comes first", may: ["comparisons", "own-comparison"], parts: [], has: kit => Boolean(kit.comparison) },
  "coaching": { name: "Coaching", needs: "Two sides", shows: "Findings and a shared plan", may: ["coaching", "own-coaching"], parts: ["two-sides"], has: () => true },
  "totals": { name: "Overview and totals", needs: "Two sides, or an official form", shows: "Totals by group, with no names", may: ["totals"], parts: [], has: kit => Boolean(kit.comparison) || (band(kit) && official(kit)) },
  "themes": { name: "Themes", needs: "A question answered in words", shows: "Grouped comments, with no exact counts", may: ["totals"], parts: [], has: kit => (kit.items || []).some(i => i.type === "text") },
  "briefs": { name: "Dashboard questions", needs: "At least one brief with a rule", shows: "Two or more decisions from the same numbers", may: ["totals"], parts: [], has: kit => (kit.briefs || []).some(b => b.rules?.length) },
  "plan": { name: "Action plan", needs: "The actions setting", shows: "Actions from four sources, with dates and owners", may: ["coaching", "own-coaching"], parts: [], has: kit => Boolean(kit.actions) },
  "requests": { name: "Requests", needs: "Help requests switched on", shows: "Requests for help, with their status", may: ["fill-form"], parts: [], has: kit => kit.collection?.supportRequests?.enabled === true },
};

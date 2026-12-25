import type { PartAbout, Template } from "../../engine/src/index.ts";

const levels = (kit: Template) => (kit.rules || []).some(r => r.kind === "band" && r.enabled !== false && (r.appliesTo || []).includes("overall"));
export default { id: "scores", name: "Scores", needs: "A rule with score levels, and weights on the sections", shows: "Scores, levels, fixes and team reports", may: ["own-result", "team-reports"], names: ["result", "official", "teams"], parts: [], order: 10, has: levels } satisfies PartAbout;

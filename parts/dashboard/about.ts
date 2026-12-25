import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "dashboard", name: "Dashboard", needs: "Nothing", shows: "The most important results on one page, arranged your way", may: ["comparisons", "team-reports", "totals"], parts: [], order: 70, has: (_kit: Template) => true } satisfies PartAbout;

import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "briefs", name: "Dashboard questions", needs: "At least one brief with a rule", shows: "Two or more decisions from the same numbers", may: ["totals"], parts: [], order: 60, has: (kit: Template) => (kit.briefs || []).some(b => b.rules?.length) } satisfies PartAbout;

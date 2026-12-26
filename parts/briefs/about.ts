import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "briefs", name: "Questions to decide", needs: "A question to decide. You add one in the step Analysis", shows: "Two or more decisions from the same numbers", may: ["totals"], parts: [], order: 60, has: (kit: Template) => (kit.briefs || []).some(b => b.rules?.length) } satisfies PartAbout;

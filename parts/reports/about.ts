import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "reports", name: "Saved reports", needs: "Nothing", shows: "Results kept as they were on one day", may: ["comparisons", "team-reports"], names: ["report"], parts: [], order: 75, has: (_kit: Template) => true } satisfies PartAbout;

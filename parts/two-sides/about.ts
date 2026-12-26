import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "two-sides", name: "Two sides", needs: "Two sides to compare", shows: "Both views side by side, and what comes first", may: ["comparisons", "own-comparison"], names: ["comparison", "overview", "between", "history"], parts: [], order: 20, has: (kit: Template) => Boolean(kit.comparison) } satisfies PartAbout;

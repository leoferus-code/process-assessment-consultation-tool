import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "themes", name: "Themes", needs: "A question answered in words", shows: "Grouped comments, with no exact counts", may: ["totals"], names: ["comments"], parts: [], order: 50, has: (kit: Template) => (kit.items || []).some(i => i.type === "text") } satisfies PartAbout;

import type { PartAbout, Template } from "../../engine/src/index.ts";

export default { id: "coaching", name: "Coaching", needs: "Two sides", shows: "Findings and a shared plan", may: ["coaching", "own-coaching"], parts: ["two-sides"], order: 30, has: (_kit: Template) => true } satisfies PartAbout;

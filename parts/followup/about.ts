import type { PartAbout } from "../../engine/src/index.ts";

export default { id: "followup", name: "Did it help?", needs: "The action plan", shows: "If the work is done, if the goal was met, and if something got better", may: ["plan:manage", "coaching", "own-coaching"], parts: ["plan"], order: 45, has: () => true } satisfies PartAbout;

import type { PartAbout } from "../../engine/src/index.ts";
import { settings } from "./library.ts";

export default {
  id: "plan", name: "Action plan", needs: "Nothing. A plan can start from a finding or from nothing", shows: "Tasks from four sources, with owners, dates and goals", may: ["plan:manage", "coaching", "own-coaching"], parts: [], order: 35, has: () => true, settings,
  permissions: { "plan:manage": { says: "Make and change action plans" } },
} satisfies PartAbout;

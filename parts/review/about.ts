import type { PartAbout } from "../../engine/src/index.ts";
import { settings } from "./queue.ts";

export default { id: "review", name: "What needs you", needs: "Nothing. It asks the other parts what is waiting", shows: "A list of what needs a person, and totals for people who may see no names", may: ["comparisons", "coaching", "team-reports", "totals", "plan:manage"], parts: [], order: 60, has: () => true, settings: value => settings(value) } satisfies PartAbout;

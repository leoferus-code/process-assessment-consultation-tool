import type { PartAbout } from "../../engine/src/index.ts";

export default { id: "calendar", name: "Calendar", needs: "The action plan, or another part with dates", shows: "A button that puts a task in a person's own calendar", may: [], parts: ["plan"], order: 40, has: () => true } satisfies PartAbout;

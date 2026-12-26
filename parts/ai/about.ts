import type { PartAbout } from "../../engine/src/index.ts";

// It works with whatever other parts are there, and needs none of them. Which AI is connected belongs to the whole copy, not to a project.
export default { id: "ai", name: "AI helper", needs: "An AI of your own, connected on the page about this PACT", shows: "Explanations, ideas and drafts, always marked as written by AI", may: [], parts: [], order: 200, has: () => true } satisfies PartAbout;

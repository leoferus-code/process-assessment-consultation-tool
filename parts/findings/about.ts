import { checkShape, Shapes } from "../../engine/src/index.ts";
import type { PartAbout } from "../../engine/src/index.ts";

const SETTINGS = Shapes.group({ sourceOldAfterMonths: Shapes.whole });
export default {
  id: "findings", name: "Findings", needs: "Nothing. With results, PACT also finds things by itself", shows: "What stands out, how it was found, and what is only a guess", may: ["comparisons", "own-comparison", "coaching", "own-coaching", "team-reports"], parts: [], order: 25, has: () => true,
  settings(value) { const { unknown, broken } = checkShape(value, SETTINGS), months = (value as { sourceOldAfterMonths?: number } | null)?.sourceOldAfterMonths; return [...unknown, ...broken, ...(typeof months === "number" && months < 1 ? [{ at: "sourceOldAfterMonths", message: "A source can count as old after 1 month or more." }] : [])]; },
} satisfies PartAbout;

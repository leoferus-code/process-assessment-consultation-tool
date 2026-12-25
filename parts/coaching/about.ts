import type { PartAbout, Template } from "../../engine/src/index.ts";
import { settings } from "./talk.ts";

export default { id: "coaching", name: "Coaching", needs: "Two sides", shows: "The talk between two people: their comments, what might explain it, and one shared plan", may: ["coaching", "own-coaching"], parts: ["two-sides"], order: 30, has: (_kit: Template) => true, settings: value => settings(value) } satisfies PartAbout;

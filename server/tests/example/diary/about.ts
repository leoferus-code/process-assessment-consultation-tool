// An example part, only for the tests. It uses everything a part can bring: tables, a permission, a door, a secret, a card and a page.
import type { PartAbout, Template } from "../../../../engine/src/index.ts";

export default {
  id: "diary", name: "Diary", needs: "At least one question", shows: "A diary for this project", may: ["diary:write"], parts: [], order: 500, has: (kit: Template) => Boolean(kit.items?.length),
  permissions: { "diary:write": { says: "Write in the diary" }, "diary:own": { says: "Read what they wrote themselves", own: true } },
  settings: value => (typeof (value as { longest?: unknown } | null)?.longest === "number" ? [] : [{ at: "longest", message: "Say how long a line may be, as a number." }]),
} satisfies PartAbout;

// Saving how a dashboard is arranged. The cards come from the other parts.
import { Shapes } from "../../engine/src/index.ts";
import type { Template } from "../../engine/src/index.ts";
import { action, Changed } from "../../server/src/part.ts";
import type { Base, PartServer } from "../../server/src/part.ts";

const { words, free, group } = Shapes;
export default { open(base: Base) {
  const { db, records, may, nextFree } = base;
  return { actions: {
    // Arranging a dashboard changes no question and no rule, so it takes effect at once, as a small new version.
    "layout.save": action({
      who: "Anyone in the project who may change settings", note: "Arranged a dashboard", input: group({ "project!": words, "layouts!": free, "version!": words }), check: (me, i) => may(me, i.project, "setup"),
      async run({ kit }, i) {
        if (i.version !== kit.version) throw new Changed();
        const version = await nextFree(i.project, kit.version, false);
        await records.publishVersion(i.project, { ...kit, layouts: i.layouts, version } as Template); await db.batch([{ sql: "UPDATE workings SET base = CASE WHEN base = ? THEN ? ELSE base END, body = json_set(body, '$.layouts', json(?)), revision = revision + 1 WHERE project = ?", values: [kit.version, version, JSON.stringify(i.layouts), i.project] }]); // a draft from before another change still has to be looked at
        return { version };
      },
    }),
  } };
} } satisfies PartServer;

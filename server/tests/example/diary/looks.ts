import type { Template } from "../../../../engine/src/index.ts";
import type { Looks } from "../../looks.ts";

export default {
  kit: (t: Template) => ({ ...t, privacy: { ...t.privacy, access: t.privacy!.access!.map(a => (["climber", "hand"].includes(a.role) ? { ...a, may: [...a.may, "diary:own"] } : ["lead", "head"].includes(a.role) ? { ...a, may: [...a.may, "diary:write", "diary:own"] } : a)) } }),
  async fill({ ok, people, project }) { const { link } = await ok("diary.write", { project, line: "SECRET line of the lead" }, people.lead); await ok("diary.write", { project, line: "SECRET line of the owner" }, people.owner); await ok("diary.keep", { secret: "SECRET key" }, people.owner); return { path: new URL(link).pathname }; },
  reads: w => [["diary.read", { project: w.project }], ["diary.mine", { project: w.project }], ["diary.show", {}]],
  doors: w => [{ path: w.made.diary.path }, { path: "/diary/not-a-key" }, { method: "POST", path: "/diary/who", body: "hello" }, { method: "POST", path: "/diary/who", body: "" }],
  changes: { "diary.keep": "Keeps a secret" },
} satisfies Looks;

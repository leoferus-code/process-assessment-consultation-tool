import type { PartAbout, Template } from "../../engine/src/index.ts";

const rule = (kit: Template, kind: string, about?: string) => (kit.rules || []).some(r => r.kind === kind && r.enabled !== false && (!about || ((r as { appliesTo?: string[] }).appliesTo || []).includes(about)));
export default { id: "totals", name: "Overview and totals", needs: "Two sides, or one person's form that counts as the official result", shows: "Totals by group, with no names", may: ["totals"], parts: [], order: 40, has: (kit: Template) => Boolean(kit.comparison) || (rule(kit, "band", "overall") && rule(kit, "select")) } satisfies PartAbout;

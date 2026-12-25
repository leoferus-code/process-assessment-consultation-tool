// What a role may see, as data (decision D36). The sentence in "sees" is for people. The list in "may" is what counts.
import { PARTS_OWN } from "./shapes.ts";
import type { Shape } from "./shapes.ts";
import type { Template } from "./types.ts";

export const PERMISSIONS: Record<string, string> = {
  "fill-form": "Fill in their own form",
  "own-result": "See their own result",
  "own-comparison": "See comparisons about themselves, after release",
  "own-coaching": "Use the coaching plan about themselves",
  "own-history": "See their own history",
  "comparisons": "See the comparisons of the people they are responsible for",
  "coaching": "Use the coaching plans of the people they are responsible for",
  "history": "See the history of the people they are responsible for",
  "team-reports": "See the team reports",
  "totals": "See totals, with no names",
  "setup": "Change the project's settings",
};

// A part may bring its own, named "<part>:<what>". The file stays valid without that part, and the permission then opens nothing.
export const PERMISSION: Shape = { is: "one-of", options: Object.keys(PERMISSIONS), parts: true };

// A role with no entry may only fill in its own form. Nothing is ever open because a setting was forgotten.
// "allowed" lists what the owner has switched on for this role. It works only for what the template marks "whenAllowed".
export function mayDo(kit: Template, role: string, permission: string, allowed: string[] = []): boolean {
  if (!Object.hasOwn(PERMISSIONS, permission) && !PARTS_OWN.test(permission)) throw new Error(`Unknown permission "${permission}"`);
  if (!kit.organization?.roles?.some(r => r.id === role)) return false;
  const entry = kit.privacy?.access?.find(a => a.role === role);
  if (!entry) return permission === "fill-form";
  return entry.may.includes(permission) || (allowed.includes(permission) && (entry.whenAllowed || []).includes(permission));
}

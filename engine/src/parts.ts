// What a part of PACT says about itself, as data (docs/v3/PARTS.md). The parts themselves are in parts/. This file knows none of them.
import type { Problem } from "./shapes.ts";
import type { Template } from "./types.ts";

export interface PartAbout {
  id: string; name: string; needs: string; shows: string; // plain words for the owner
  may: string[]; // the permissions it uses
  names?: string[]; // the first words of its action names, besides its own id, which is always one. Or one whole action name. Nobody else can use them.
  parts: string[]; // ids it can't work without
  knows?: string[]; // what it must always be able to answer when other parts ask, such as "names.known". Whoever asks can hear when it can't (Wait.missed)
  order: number; // its place in lists
  has(kit: Template): boolean; // does this project have what the part needs?
  settings?(value: unknown, kit: Template): Problem[]; // what is wrong with its settings in the project file, under modules[].settings
  permissions?: Record<string, { says: string; own?: boolean }>; // permissions it brings, each named "<id>:<what>". "own" is only about the person themself, so an owner doesn't get it, and it needs no two-step sign-in.
}
export type Parts = Record<string, PartAbout>;

// ---------- What a part gets to see ----------
// A part gets its own copy, and nobody can change that copy. So a mistake in a part can't change a project, a round or a person for the rest of PACT.
const done = new WeakSet<object>(), copies = new WeakMap<object, unknown>();
const plain = (x: unknown): x is Record<string, unknown> | unknown[] => { if (typeof x !== "object" || x === null) return false; const p = Object.getPrototypeOf(x); return Array.isArray(x) || p === Object.prototype || p === null; };
export function freeze<T>(x: T): T { if (plain(x) && !done.has(x)) { done.add(x); Object.freeze(x); Object.values(x).forEach(freeze); } return x; }
export function handOver<T>(x: T): T {
  if (!plain(x) || done.has(x)) return x;
  const made = copies.get(x); if (made) return made as T;
  const copy: any = Array.isArray(x) ? [] : {}; copies.set(x, copy);
  for (const [k, v] of Object.entries(x)) Object.defineProperty(copy, k, { value: handOver(v), enumerable: true, writable: true, configurable: true });
  done.add(copy); return Object.freeze(copy);
}

export const aboutOf = (parts: Parts, id: string): PartAbout | undefined => (Object.hasOwn(parts, id) ? parts[id] : undefined);

// A part this copy doesn't have, or that is broken, is off. So is one that fails here.
export function partOn(kit: Template, id: string, parts: Parts, seen: string[] = []): boolean {
  const part = aboutOf(parts, id);
  if (!part || seen.includes(id) || kit.modules?.find(m => m.id === id)?.enabled === false) return false;
  const own = handOver(kit);
  try { return part.has(own) === true && part.parts.every(p => partOn(kit, p, parts, [...seen, id])); } catch { return false; }
}
// What the owner sees before switching something on or off.
export function partList(kit: Template, parts: Parts) {
  const all = Object.entries(parts).sort(([a, x], [b, y]) => x.order - y.order || (a < b ? -1 : 1)), own = handOver(kit), ready = (p: PartAbout) => { try { return p.has(own) === true && p.parts.every(x => partOn(kit, x, parts)); } catch { return false; } };
  return all.map(([id, p]) => ({ id, name: p.name, on: partOn(kit, id, parts), ready: ready(p), needs: p.needs, shows: p.shows, may: p.may, alsoOff: all.filter(([, o]) => o.parts.includes(id)).map(([o]) => o), undo: "Switch it back on. Nothing is deleted, and old reports still open." }));
}
// Parts the project file names, which this copy doesn't have. The file stays valid, and the owner is told.
export const partsMissing = (kit: Template, parts: Parts): string[] => (kit.modules || []).filter(m => m.type !== "add-on" && m.version === undefined && !aboutOf(parts, m.id)).map(m => m.id);
// What is wrong with the parts a project file switches on. A part that fails while it looks says nothing, because it is off anyway.
export function checkParts(given: Template, parts: Parts): Problem[] {
  const kit = handOver(given);
  const out: Problem[] = [];
  for (const m of kit.modules || []) {
    const part = aboutOf(parts, m.id), at = `modules > ${m.id}`;
    if (!part) continue;
    try {
      if (m.enabled === true && !(part.has(kit) && part.parts.every(p => aboutOf(parts, p)?.has(kit) !== false))) out.push({ at, message: `"${part.name}" is switched on, but the project doesn't have what it needs: ${part.needs.toLowerCase()}.` });
      if (m.settings !== undefined && part.settings) for (const p of part.settings(m.settings, kit)) if (typeof p?.message === "string") out.push({ at: `${at} > settings${p.at ? ` > ${p.at}` : ""}`, message: p.message });
    } catch { /* it is off */ }
  }
  return out;
}

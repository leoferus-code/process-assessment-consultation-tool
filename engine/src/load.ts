// Starting the parts, one by one. A part that fails, or never finishes, is left out. The server and the screens both use this.
// It isn't in index.ts, because it calculates nothing.
import { handOver } from "./parts.ts";
import type { PartAbout, Parts } from "./parts.ts";
import type { Template } from "./types.ts";

export type Files = Record<string, () => Promise<{ default: unknown }>>;
export interface BrokenPart { id: string; name: string | null; why: string }
declare const setTimeout: (work: () => void, ms: number) => unknown, clearTimeout: (timer: any) => void;

// Runs the work of one part in a way that a host can tell later whose work it was.
export type Inside = <T>(part: string, work: () => T) => T;
export class TooSlow extends Error { constructor() { super("It took too long."); this.name = "TooSlow"; } }
// Waits for something, but not forever.
export async function within<T>(ms: number, work: () => T | Promise<T>): Promise<T> {
  let timer: unknown;
  try { return await Promise.race([Promise.resolve().then(work), new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new TooSlow()), ms); })]); } finally { clearTimeout(timer); }
}
export const WHY = { slow: "It took too long to start.", start: "It couldn't start.", twice: "It is here twice, or its name doesn't match its folder.", tables: "It couldn't get its tables ready.", newer: "Its saved information was made by a newer version of this part.", clash: (what: string) => `Another part already uses the name "${what}".`, shape: "It isn't put together the way PACT expects." };
export class Unfit extends Error {}

const words = (v: unknown): v is string => typeof v === "string" && v.trim() !== "", lines = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === "string");
function sound(id: string, a: PartAbout): PartAbout {
  if (!a || typeof a !== "object") throw new Unfit(WHY.shape);
  if (a.id !== id) throw new Unfit(WHY.twice);
  if (![a.name, a.needs, a.shows].every(words) || !lines(a.may) || !lines(a.parts) || typeof a.order !== "number" || typeof a.has !== "function" || (a.settings !== undefined && typeof a.settings !== "function") || Object.entries(a.permissions ?? {}).some(([p, x]) => !p.startsWith(`${id}:`) || !words(x?.says))) throw new Unfit(WHY.shape);
  // It must be able to answer for a project with nothing in it.
  a.has(handOver({ id: "x", version: "1.0.0" }) as Template);
  return a;
}
// Reads one file of every part. "use" may do more with it, and may fail too.
export async function startParts<T>(files: Files, ms: number, use: (id: string, file: any) => T | Promise<T>, tell: (id: string, e: unknown) => void, inside: Inside = (_, work) => work()): Promise<{ ready: Record<string, T>; broken: BrokenPart[] }> {
  const broken: BrokenPart[] = [], got = await Promise.all(Object.entries(files).map(async ([id, load]) => {
    try { return [id, await within(ms, () => inside(id, async () => use(id, (await load()).default)))] as const; }
    catch (e) { tell(id, e); broken.push({ id, name: null, why: e instanceof Unfit ? e.message : e instanceof TooSlow ? WHY.slow : WHY.start }); return null; }
  }));
  return { ready: Object.fromEntries(got.filter(x => x !== null)), broken };
}
export async function startAbouts(files: Files, ms: number, tell: (id: string, e: unknown) => void, inside?: Inside): Promise<{ parts: Parts; broken: BrokenPart[] }> { const { ready, broken } = await startParts(files, ms, sound, tell, inside); return { parts: ready, broken }; }

// The pages inside a project: those of the base, and those of every part that is on. Each says who may use it. The server checks again, every time.
import type { ReactNode } from "react";
import type { Template } from "../../engine/src/index.ts";
import type { BrokenPart } from "../../engine/src/load.ts";
import { partPages } from "./part.tsx";
import { STEPS } from "./steps.ts";

export interface Project { id: string; name: string; example: boolean; owner: boolean; role: string | null; needsTwoStep: boolean; may: string[]; parts: Record<string, boolean>; broken?: BrokenPart[]; kit: Template } // broken: only for people who run the project
export interface PageProps { p: Project; arg: string[]; again(): Promise<void>; link(page: string, ...arg: string[]): string }
export interface PageDef { id: string; order: number; open(p: Project): boolean; show(props: PageProps): ReactNode; path?: boolean; next?(p: Project, arg?: string[]): string | null | undefined } // path: part of the main way through a project. next: the page that comes after this one, or null when nothing does. Without it, the main way decides.
export { STEPS };
export const PAGES: PageDef[] = [];
// In the order of the steps, and inside a step by each page's own number. That is the order of the tabs, and of the main way through a project.
const step = (id: string) => STEPS.indexOf(id.split("/")[0]!);
export const openPages = (p: Project): PageDef[] => [...PAGES.filter(x => x.open(p)), ...partPages(p)].sort((a, b) => step(a.id) - step(b.id) || a.order - b.order);

// What comes after a page. The main way is build, collect, discover and act, and then the next round. Setting up is behind somebody by then, so nothing leads back to it.
export function nextPage(here: string, open: PageDef[], p?: Project, arg: string[] = []): PageDef | null {
  let said: string | null | undefined; try { said = p && open.find(x => x.id === here)?.next?.(p, arg); } catch (e) { console.error(e); }
  if (said === null) return null;
  const named = said && open.find(x => x.id === said); if (named) return named;
  const path = open.filter(x => x.path), at = path.findIndex(x => x.id === here), round = path.find(x => x.id.startsWith("collect/"));
  if (at >= 0) return path[at + 1] ?? round ?? null;
  return path.find(x => step(x.id) > step(here)) ?? round ?? null;
}

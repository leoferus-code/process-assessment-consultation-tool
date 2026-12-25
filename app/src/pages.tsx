// The pages inside a project: those of the base, and those of every part that is on. Each says who may use it. The server checks again, every time.
import type { ReactNode } from "react";
import type { Template } from "../../engine/src/index.ts";
import type { BrokenPart } from "../../engine/src/load.ts";
import { partPages } from "./part.tsx";
import { STEPS } from "./steps.ts";

export interface Project { id: string; name: string; example: boolean; owner: boolean; role: string | null; needsTwoStep: boolean; may: string[]; parts: Record<string, boolean>; broken?: BrokenPart[]; kit: Template } // broken: only for people who run the project
export interface PageProps { p: Project; arg: string[]; again(): Promise<void>; link(page: string, ...arg: string[]): string }
export interface PageDef { id: string; order: number; open(p: Project): boolean; show(props: PageProps): ReactNode; path?: boolean } // path: part of the main way through a project
export { STEPS };
export const PAGES: PageDef[] = [];
// In the order of the steps, and inside a step by each page's own number. That is the order of the tabs, and of the main way through a project.
const step = (id: string) => STEPS.indexOf(id.split("/")[0]!);
export const openPages = (p: Project): PageDef[] => [...PAGES.filter(x => x.open(p)), ...partPages(p)].sort((a, b) => step(a.id) - step(b.id) || a.order - b.order);

// The next page on the main way. It always leads somewhere.
export function nextPage(here: string, open: PageDef[]): PageDef | null {
  const path = open.filter(x => x.path), at = path.findIndex(x => x.id === here);
  if (at >= 0) return path[at + 1] ?? path.find(x => x.id.startsWith("collect/")) ?? path[0] ?? null;
  return path.find(x => step(x.id) > step(here)) ?? path[0] ?? null;
}

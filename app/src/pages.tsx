// The pages inside a project. Each says who may use it and which part of the project it needs. The server checks again, every time.
import type { ReactNode } from "react";
import type { Template } from "../../engine/src/index.ts";

export interface Project { id: string; name: string; example: boolean; owner: boolean; role: string | null; needsTwoStep: boolean; may: string[]; parts: Record<string, boolean>; kit: Template }
export interface PageProps { p: Project; arg: string[]; again(): Promise<void>; link(page: string, ...arg: string[]): string }
export interface PageDef { id: string; open(p: Project): boolean; show(props: PageProps): ReactNode; path?: boolean } // path: part of the main way through a project
export const STEPS = ["build", "collect", "discover", "act", "setup"];
export const PAGES: PageDef[] = [];
// The order of the tabs, and of the main way through a project.
const ORDER = ["build/setup", "build/preview", "build/survey", "build/parts", "build/file", "collect/rounds", "collect/mine", "discover/overview", "discover/compare", "discover/results", "discover/teams", "discover/answers", "discover/themes", "discover/totals", "discover/between", "discover/history", "discover/dashboard", "discover/reports", "act/requests", "setup/people", "setup/safe", "setup/log"];
export const openPages = (p: Project): PageDef[] => PAGES.filter(x => x.open(p)).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

// The next page on the main way. It always leads somewhere.
export function nextPage(here: string, open: PageDef[]): PageDef | null {
  const path = open.filter(x => x.path), at = path.findIndex(x => x.id === here), step = here.split("/")[0]!;
  if (at >= 0) return path[at + 1] ?? path.find(x => x.id.startsWith("collect/")) ?? path[0] ?? null;
  return path.find(x => STEPS.indexOf(x.id.split("/")[0]!) > STEPS.indexOf(step)) ?? path[0] ?? null;
}

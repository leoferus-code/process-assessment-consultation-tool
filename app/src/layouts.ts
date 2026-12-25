// Which cards a dashboard can hold for one project, and the arrangement PACT suggests.
import type { Layout, LayoutCard, Template } from "../../engine/src/index.ts";
import { openCards, partIsOn } from "./part.tsx";
import type { Project } from "./part.tsx";
import { W } from "./words.ts";

// Every kind of card this project can fill.
export function cardsFor(p: Project, t: Template): string[] {
  const on = (part: string) => partIsOn(p, part, t), sides = on("two-sides");
  return ["summary", ...(on("scores") ? ["official", "sections", "teams", "fixes"] : []), ...(sides ? ["first", "gaps", "coverage"] : []), ...(on("totals") ? ["totals"] : []), ...openCards(p, t, true).map(c => c.type), ...(t.briefs?.some(b => b.rules?.length) && on("scores") ? ["brief"] : []), "rounds", ...((t.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed && sides ? ["observers"] : []), ...(on("requests") ? ["requests"] : []), "note"];
}
export function suggested(p: Project, t: Template, id = "dashboard"): Layout {
  const cards: LayoutCard[] = [];
  for (const type of cardsFor(p, t).filter(c => c !== "note" && c !== "rounds")) {
    if (type === "brief") for (const b of (t.briefs ?? []).filter(x => x.rules?.length)) cards.push({ id: `brief-${b.id}`, type, brief: b.id, size: "full" });
    else cards.push({ id: type, type, size: ["first", "gaps", "sections", "fixes"].includes(type) ? "full" : "half" });
  }
  return { id, label: W.discover.dashboard, cards };
}

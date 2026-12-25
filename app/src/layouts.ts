// Which cards a dashboard can hold for one project, and the arrangement PACT suggests.
import { partOn } from "../../engine/src/index.ts";
import type { Layout, LayoutCard, Template } from "../../engine/src/index.ts";
import { W } from "./words.ts";

// Every kind of card this project can fill.
export function cardsFor(t: Template): string[] {
  const on = (part: string) => partOn(t, part), sides = on("two-sides"), text = on("themes");
  return ["summary", ...(on("scores") ? ["official", "sections", "teams", "fixes"] : []), ...(sides ? ["first", "gaps", "coverage"] : []), ...(on("totals") ? ["totals"] : []), ...(text ? ["themes"] : []), ...(t.briefs?.some(b => b.rules?.length) && on("scores") ? ["brief"] : []), "rounds", ...((t.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed && sides ? ["observers"] : []), ...(on("requests") ? ["requests"] : []), "note"];
}
export function suggested(t: Template, id = "dashboard"): Layout {
  const cards: LayoutCard[] = [];
  for (const type of cardsFor(t).filter(c => c !== "note" && c !== "rounds")) {
    if (type === "brief") for (const b of (t.briefs ?? []).filter(x => x.rules?.length)) cards.push({ id: `brief-${b.id}`, type, brief: b.id, size: "full" });
    else cards.push({ id: type, type, size: ["first", "gaps", "sections", "fixes"].includes(type) ? "full" : "half" });
  }
  return { id, label: W.discover.dashboard, cards };
}

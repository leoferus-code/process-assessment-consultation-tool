// The AI gate (decisions D29 and D35). Every request to any AI goes through it. No AI is connected before Phase 4.
// What is hidden or not released is taken out first, before any switch is looked at, so no switch can bring it back.
export interface Sendable { kind: "group" | "person" | "official" | "comment"; released: boolean; hidden: boolean; facts: unknown }
export interface Switches { names: boolean; comments: boolean }

export function mayLeave(list: Sendable[], switches: Switches): Sendable[] {
  return list.filter(x => !x.hidden && x.released).filter(x => (x.kind === "person" ? switches.names === true : x.kind === "comment" ? switches.comments === true : x.kind === "group" || x.kind === "official"));
}

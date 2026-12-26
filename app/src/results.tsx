// The pieces a page about results is made of: picking a round, its own words, printing and saving. It holds no result itself.
import { useContext } from "react";
import type { ReactNode } from "react";
import { groupMinimum } from "../../engine/src/index.ts";
import type { Item, Template } from "../../engine/src/index.ts";
import { useAsk } from "./api.ts";
import { Button, Card, go, Go, Moves, niceDate, Pick, saveFile, Waiting } from "./pieces.tsx";
import { Here } from "./part.tsx";
import type { PageProps } from "./pages.tsx";
import { W } from "./words.ts";

const D = W.discover, SEES = ["comparisons", "team-reports", "setup"];
export interface Round { id: string; label: string | null; round: number | null; subject: string | null; scope: string | null; groups: { by: string; name: string }[]; version: string; created: string; released: string | null; stopped: string | null; sent: number; started: number; seats: number; asked: number; outside: boolean; people: { side: string; name: string }[]; release: boolean }
export const title = (q: Item | undefined, id = "") => (q?.title as string | undefined) ?? q?.text ?? id;
// Nothing to show. While answers are coming in, it says what is still missing. The class "nothing" takes the line "What to do" out of the help above, because there is nothing yet to do it with.
export function Empty({ children }: { children?: ReactNode }) {
  const p = useContext(Here), mine = p && SEES.some(x => p.may.includes(x)), rounds = useAsk<Round[]>("collection.list", mine ? { project: p.id } : null, 30), link: PageProps["link"] = (to, ...more) => `#/p/${p!.id}/${to}${more.map(m => `/${encodeURIComponent(m)}`).join("")}`;
  if (mine && rounds.loading && !rounds.data) return <Waiting />;
  const open = (rounds.data ?? []).filter(r => !r.released && !r.stopped && r.sent !== null && r.sent + r.started > 0).sort((a, b) => b.sent - a.sent)[0];
  return p && open ? <NotYet p={p} round={open} link={link} /> : <Card cls="nothing" title={D.none}><p>{children ?? D.noneMore}</p></Card>;
}
export const Print = () => <Button onClick={() => { document.querySelectorAll("main details").forEach(d => { (d as HTMLDetailsElement).open = true; }); setTimeout(() => print(), 50); }}>{D.print}</Button>;
const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v), safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; }; // a spreadsheet must never run a comment as a formula
export const Export = ({ name, rows }: { name: string; rows: () => unknown[][] }) => <Button onClick={() => saveFile(`${name.replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`, `\uFEFF${rows().map(r => r.map(cell).join(",")).join("\r\n")}\r\n`, "text/csv")}>{D.export}</Button>;
// A round keeps the words and rules it was made with. An older one asks for its own.
export function useKit(p: PageProps["p"], round: { id: string; version: string } | null | undefined): Template | null { const old = round && round.version !== p.kit.version ? round.id : null, got = useAsk<Template>("collection.kit", old ? { collection: old } : null); return !round ? null : old ? got.data : p.kit; }
// A page about one round picks the newest finished one first.
export function useRound(p: PageProps["p"], arg: string[], fits: (r: Round) => boolean) { const rounds = useAsk<Round[]>("collection.list", { project: p.id }), list = (rounds.data ?? []).filter(fits), at = list.find(r => r.id === arg[0]) ?? list[0]; return { rounds, list, at }; }
export const nameOf = (r: { label: string | null; round: number | null; created?: string }) => r.label ?? `${D.numbered(r.round ?? 1)}, ${niceDate(r.created)}`;
export const PickRound = ({ list, at, to }: { list: Round[]; at: Round; to: (id: string) => string }) => (list.length > 1 ? <Pick label={D.pickRound} value={at.id} set={v => go(to(v))} options={list.map(r => [r.id, nameOf(r)] as const)} /> : <p className="quiet">{nameOf(at)}</p>);
export const isTwoSided = (p: PageProps["p"]) => Boolean(p.kit.organization?.perspectives?.length);
// Too early for results. It says how many answers are missing, why, and what to do.
export function NotYet({ p, round, link }: { p: PageProps["p"]; round: { id: string; sent: number | null; released: string | null } | undefined; link: PageProps["link"] }) {
  const least = groupMinimum(p.kit), sent = round?.sent ?? 0, more = least - sent, to = p.may.includes("setup");
  if (!round || round.sent === null) return <Card cls="nothing" title={D.none}><p>{D.noneMore}</p>{to ? <Moves><Go main to={link("collect")}>{D.ask}</Go></Moves> : null}</Card>;
  if (isTwoSided(p)) return <Card cls="chosen nothing" title={D.stillOpen}><p>{D.pairWait(sent)}</p>{to ? <Moves><Go main to={link("collect/rounds", round.id)}>{D.toRound}</Go></Moves> : null}</Card>;
  return <Card cls="chosen nothing" title={more > 0 ? D.needed(more) : D.stillOpen}><p>{more > 0 ? D.neededMore(least, sent) : D.enough}</p>{more > 0 ? <p>{round.released ? D.neededClosed : D.neededHow}</p> : <p className="quiet">{D.stillOpenMore}</p>}{to ? <Moves><Go main to={round.released ? link("collect") : link("collect/rounds", round.id)}>{round.released ? D.newRound : D.toRound}</Go></Moves> : null}</Card>;
}

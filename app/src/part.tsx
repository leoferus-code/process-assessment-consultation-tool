// What a part may use on the screens, and what it gives back (docs/v3/PARTS.md). A part imports only this file and engine/src.
// Everything a part draws stands behind its own safety net, so a fault there never takes the page along.
import { Component, createContext, Suspense, useContext, useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { freeze, handOver, partOn, PERMISSIONS } from "../../engine/src/index.ts";
import type { LayoutCard, Parts, Template } from "../../engine/src/index.ts";
import { startAbouts, startParts, Unfit, WHY } from "../../engine/src/load.ts";
import type { BrokenPart } from "../../engine/src/load.ts";
import { ABOUTS } from "../../parts/list.about.ts";
import { APPS } from "../../parts/list.app.ts";
import type { PageProps, Project } from "./pages.tsx";
import { STEPS } from "./steps.ts";
import { Waiting } from "./pieces.tsx";
import type { Me } from "./pieces.tsx";
import type { Round } from "./results.tsx";
import { W } from "./words.ts";
import type { PageWords } from "./words.ts";

export * from "./api.ts";
export * from "./pieces.tsx";
export * from "./results.tsx";
export { bare, readRows, readTable, TABLES } from "./upload.ts";
export type { PageProps, Project } from "./pages.tsx";
export type { PageWords } from "./words.ts";
export { W } from "./words.ts";

export interface PartPage { id: string; order: number; open(p: Project): boolean; show(props: PageProps): ReactNode; path?: boolean; next?(p: Project): string | null | undefined } // id: "<step>/<name>". Steps: build, collect, discover, act, setup. path: part of the main way through a project. next: the page "Finished here?" leads to, if this person can open it, or null for no such box
// A page outside any project, at #/copy/<id>. For the person this copy belongs to, or for anyone signed in: "open" decides. brief: here the question comes first, and the help is one closed line under it.
export interface CopyPage { id: string; order: number; open(me: Me): boolean; brief?(arg: string[]): boolean; show(props: { me: Me; arg: string[]; link(...arg: string[]): string }): ReactNode }
export interface CardProps { p: Project; t: Template; card: LayoutCard; round: Round | null; picked: boolean; link: PageProps["link"] } // t: the project as it is now. round: the finished round the reader looks at. picked: they chose it themselves.
export interface PartCard {
  type: string; order: number; size?: "half" | "full";
  open(kit: Template, on: (part: string) => boolean): boolean; // can this project fill it? "on" says whether another part is on.
  show(props: CardProps): ReactNode;
  use?: "earlier" | "groups" | "decide"; // what a reader can choose above the dashboard: compare with the round before, compare groups, or one question to decide
  onlyAsked?: boolean; // left out of the arrangement PACT suggests
  kinds?(kit: Template): { label: string; set: Partial<LayoutCard> }[]; // when one type stands for several cards, such as one for each question to decide
}
// A piece shown inside another page. "open" says whether it has something to say here. Without it, it always has.
export type Piece<About = any> = ComponentType<About> | { show: ComponentType<About>; open?(about: About): boolean; order?: number };
export interface PartApp { pages?: PartPage[]; copyPages?: CopyPage[]; cards?: PartCard[]; slots?: Record<string, Piece>; words?: { pages?: Record<string, PageWords>; cards?: Record<string, string> } }

// ---------- Starting ----------
interface Open { id: string; order: number; pages: PartPage[]; copyPages: CopyPage[]; cards: PartCard[]; slots: Record<string, Exclude<Piece, ComponentType<any>>> }
export const PARTS: { abouts: Parts; open: Open[]; broken: BrokenPart[] } = { abouts: {}, open: [], broken: [] };
const group = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v), isPiece = (v: unknown): v is ComponentType<any> => typeof v === "function" || (group(v) && "$$typeof" in v);
function sound(id: string, a: PartApp): Open {
  const { pages = [], copyPages = [], cards = [], slots = {}, words = {} } = group(a) ? a : ({} as PartApp), fine = (x: any) => group(x) && typeof x.open === "function" && typeof x.show === "function" && typeof x.order === "number";
  if (!group(a) || ![pages, copyPages, cards].every(l => Array.isArray(l) && l.every(fine)) || !group(slots) || !Object.values(slots).every(s => isPiece(s) || (group(s) && isPiece(s.show))) || pages.some(x => !STEPS.includes(String(x.id).split("/")[0]!) || !words.pages?.[x.id]) || copyPages.some(x => typeof x.id !== "string" || !words.pages?.[`copy/${x.id}`]) || cards.some(c => typeof c.type !== "string" || !words.cards?.[c.type])) throw new Unfit(WHY.shape);
  return { id, order: 0, pages, copyPages, cards, slots: Object.fromEntries(Object.entries(slots).map(([place, s]) => [place, isPiece(s) ? { show: s } : s])) };
}
// Waits for the parts, but not for long. One that fails, or comes too late, is left out.
export async function openParts(files = { about: ABOUTS as import("../../engine/src/load.ts").Files, app: APPS as import("../../engine/src/load.ts").Files }, wait = 5000, own: string[] = []): Promise<void> {
  const tell = (id: string, e: unknown) => console.error(`Part "${id}" was left out:`, e), { parts, broken } = await startAbouts(files.about, wait, tell), words = new Map<string, PartApp["words"]>();
  const started = await startParts(Object.fromEntries(Object.entries(files.app).filter(([id]) => Object.hasOwn(parts, id))), wait, (id, file: PartApp) => { const o = sound(id, file); words.set(id, file.words); return o; }, tell);
  for (const b of started.broken) { broken.push({ ...b, name: parts[b.id]?.name ?? null }); delete parts[b.id]; }
  const taken = new Set(own), open: Open[] = [];
  for (const id of Object.keys(files.about).filter(x => Object.hasOwn(started.ready, x))) { // in the order of the list, so the one that was here first keeps its names
    const o = started.ready[id]!, names = [...o.pages.map(x => x.id), ...o.copyPages.map(x => `copy/${x.id}`), ...o.cards.map(c => `card ${c.type}`)], clash = names.find((n, i) => taken.has(n) || names.indexOf(n) !== i);
    if (clash) { tell(id, WHY.clash(clash)); broken.push({ id, name: parts[id]!.name, why: WHY.clash(clash) }); delete parts[id]; continue; }
    names.forEach(n => taken.add(n)); open.push({ ...o, order: parts[id]!.order });
    const said = words.get(id); for (const x of [...o.pages.map(x => x.id), ...o.copyPages.map(x => `copy/${x.id}`)]) W.pages[x] = said!.pages![x]!; for (const c of o.cards) W.cards[c.type] = said!.cards![c.type]!;
  }
  freeze(W); // from here on, no part can change a sentence of another
  PARTS.abouts = parts; PARTS.broken = broken; PARTS.open = open.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
}

// ---------- Is a part on? ----------
// What a part gets on the screens is its own copy too, and can't be changed.
// The server decides for a project as it is now. For a draft that isn't published, the draft itself is asked too. A part that is broken on the server is off everywhere.
export const partIsOn = (p: Project, id: string, draft?: Template): boolean => (draft ? Object.hasOwn(p.parts, id) && partOn(draft, id, PARTS.abouts) : p.parts[id] === true && Object.hasOwn(PARTS.abouts, id));
// What a permission means, also one that a part brought.
export const permissionSays = (id: string): string => PERMISSIONS[id] ?? PARTS.abouts[id.split(":")[0]!]?.permissions?.[id]?.says ?? id;
export const partPermissions = (): [string, string][] => Object.values(PARTS.abouts).flatMap(a => Object.entries(a.permissions ?? {}).map(([id, x]): [string, string] => [id, x.says]));
const sure = (ask: () => boolean) => { try { return ask() === true; } catch (e) { console.error(e); return false; } };
export const partPages = (p: Project) => PARTS.open.filter(o => partIsOn(p, o.id)).flatMap(o => o.pages.filter(x => sure(() => x.open(handOver(p)))).map(x => ({ ...x, ...(x.next ? { next: (p: Project) => x.next!(handOver(p)) } : {}), part: o.id, show: (props: PageProps) => <Net part={o.id} at={props.arg.join("/")}><Run show={() => x.show(handOver(props))} /></Net> })));
export const partCopyPages = (me: Me) => PARTS.open.flatMap(o => o.copyPages.filter(x => sure(() => x.open(handOver(me)))).map(x => ({ ...x, part: o.id }))).sort((a, b) => a.order - b.order);

// ---------- The safety net ----------
const Run = ({ show }: { show(): ReactNode }) => <>{show()}</>;
class Catch extends Component<{ children: ReactNode; part: string; at: string }, { broke: boolean }> {
  override state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  override componentDidCatch(e: unknown) { console.error(`Part "${this.props.part}" stopped:`, e); }
  override componentDidUpdate(before: { at: string }) { if (before.at !== this.props.at && this.state.broke) this.setState({ broke: false }); }
  override render() { return this.state.broke ? <Broken /> : this.props.children; }
}
export const Broken = () => <p className="say watch" role="status">! {W.part.broken}</p>;
// A piece that never finishes drawing counts as broken after a while.
function Patient() { const [late, setLate] = useState(false); useEffect(() => { const t = setTimeout(() => setLate(true), 20_000); return () => clearTimeout(t); }, []); return late ? <Broken /> : <Waiting />; }
// "display: contents" keeps the box itself out of the layout. A part's own style.css only reaches inside it.
export const Net = ({ part, at = "", children }: { part: string; at?: string; children: ReactNode }) => <div className={`part part-${part}`}><Catch part={part} at={at}><Suspense fallback={<Patient />}>{children}</Suspense></Catch></div>;

// ---------- Pieces inside another page ----------
export const Here = createContext<Project | null>(null);
export const useProject = () => useContext(Here); // the open project, for a piece that needs it
// Places the base fills by itself. The parts come after.
export const OWN: { place: string; show: ComponentType<any>; open?(about: any): boolean }[] = [];
// Shows what every working part put at a place. "children" show when there is nothing.
const piecesAt = (name: string, given: object, p: Project | null, draft?: Template, about = handOver(given)) => PARTS.open.flatMap(o => { const s = Object.hasOwn(o.slots, name) ? o.slots[name] : undefined; return s && (!p || partIsOn(p, o.id, draft)) && (!s.open || sure(() => s.open!(about))) ? [{ id: o.id, Show: s.show, order: s.order ?? o.order }] : []; }).sort((a, b) => a.order - b.order);
export const filled = (name: string, about: object, p: Project | null, draft?: Template) => piecesAt(name, about, p, draft).length > 0;
export function Slot<About extends object>({ name, about, draft, children }: { name: string; about: About; draft?: Template; children?: ReactNode }) {
  const p = useContext(Here), own = OWN.filter(o => o.place === name && (!o.open || sure(() => o.open!(about)))), found = piecesAt(name, about, p, draft);
  const theirs = handOver(about);
  if (!own.length && !found.length) return <>{children}</>;
  return <>{own.map(({ show: Show }, n) => <Show key={n} {...about} />)}{found.map(({ id, Show }) => <Net key={id} part={id}><Show {...theirs} /></Net>)}</>;
}

// ---------- Cards ----------
const allCards = () => PARTS.open.flatMap(o => o.cards.map(c => ({ ...c, part: o.id }))).sort((a, b) => a.order - b.order);
// The cards this project can fill, one line for each kind.
export function openCards(p: Project, given: Template, draft = false): { type: string; label: string; size: "half" | "full"; set: Partial<LayoutCard>; use?: PartCard["use"]; onlyAsked: boolean }[] {
  const t = handOver(given), on = (id: string) => partIsOn(p, id, draft ? t : undefined);
  return allCards().filter(c => on(c.part) && sure(() => c.open(t, on))).flatMap(c => { const one = { type: c.type, label: W.cards[c.type]!, size: c.size ?? ("half" as const), set: {}, ...(c.use ? { use: c.use } : {}), onlyAsked: c.onlyAsked === true }; try { return c.kinds ? c.kinds(t).map(k => ({ ...one, ...k })) : [one]; } catch (e) { console.error(e); return []; } });
}
export const cardTitle = (t: Template, c: LayoutCard): string => { const def = allCards().find(x => x.type === c.type); try { const k = def?.kinds?.(handOver(t)).find(k => Object.entries(k.set).every(([f, v]) => (c as unknown as Record<string, unknown>)[f] === v)); if (k) return k.label; } catch { /* its own name will do */ } return W.cards[c.type] ?? W.part.unknownCard; };
export function ShowCard(given: CardProps): ReactNode {
  const props = handOver(given), def = allCards().find(c => c.type === props.card.type), on = (id: string) => partIsOn(props.p, id);
  if (!def) return <p className="quiet">{W.part.noCard}</p>;
  if (!on(def.part)) return <p className="quiet">{W.part.offCard}</p>;
  if (!sure(() => def.open(props.t, on))) return <p className="quiet">{W.part.emptyCard}</p>;
  return <Net part={def.part} at={`${props.round?.id} ${props.card.id}`}><Run show={() => def.show(props)} /></Net>;
}

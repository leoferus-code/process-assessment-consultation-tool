// The dashboard: cards from every part that is on, arranged by whoever runs the project.
import { useState } from "react";
import type { Layout, LayoutCard, Template } from "../../engine/src/index.ts";
import { After, ask, Button, Card, cardTitle, count, Field, List, Moves, nameOf, openCards, Pick, Print, ShowCard, Shown, Tick, useAsk, useDo, useProject, W, Waiting } from "../../app/src/part.tsx";
import type { CardProps, PageProps, PartApp, Project, Round } from "../../app/src/part.tsx";
import { C, cards, D, pages } from "./words.ts";

// ---------- The arrangement PACT suggests ----------
const cardOf = (c: ReturnType<typeof openCards>[number]): LayoutCard => ({ id: [c.type, ...Object.values(c.set)].join("-"), type: c.type, size: c.size, ...c.set });
const suggested = (p: Project, t: Template, id = "dashboard", draft = false): Layout => ({ id, label: D.dashboard, cards: openCards(p, t, draft).filter(c => !c.onlyAsked).map(cardOf) });

// Who answered, in two numbers. Without a finished round, how complete the pairs are, if a part can say so.
function Summary(x: CardProps) {
  if (x.round && x.round.sent !== null) return <div className="figures"><div><strong className="number">{x.round.sent}</strong><span>{W.rounds.sent}</span></div><div><strong className="number">{x.round.started}</strong><span>{W.rounds.started}</span></div></div>;
  return openCards(x.p, x.t).some(c => c.type === "coverage") ? <ShowCard {...x} card={{ ...x.card, type: "coverage" }} /> : <p className="quiet">{W.part.emptyCard}</p>;
}
function DashboardPage({ p, link, again }: PageProps) {
  const t = p.kit, rounds = useAsk<Round[]>("collection.list", { project: p.id }), done = (rounds.data ?? []).filter(r => r.released && !r.stopped), [pick, setPick] = useState(""), at = done.find(r => r.id === pick) ?? done[0] ?? null, all = openCards(p, t);
  const saved = (t.layouts ?? []).filter(l => p.owner || !l.for?.length || (p.role && l.for.includes(p.role))), [which, setWhich] = useState(""), base = saved.find(l => l.id === which) ?? saved[0] ?? suggested(p, t), [edit, setEdit] = useState<Layout | null>(null), layout = edit ?? base, work = useDo(), [next, setNext] = useState("");
  // What the reader can choose above the cards. The parts say which cards answer which choice.
  const asks = all.filter(c => c.use === "decide"), earlier = all.find(c => c.use === "earlier"), groups = all.find(c => c.use === "groups"), [decide, setDecide] = useState(""), [compare, setCompare] = useState(""), wanted = asks[Number(decide)], beside = compare === "earlier" ? earlier : compare === "groups" ? groups : undefined;
  const change = (cards: LayoutCard[]) => setEdit({ ...layout, cards }), cards = layout.cards, shown = edit ? cards : [...(beside && !(compare === "earlier" && cards.some(c => c.type === beside.type)) ? [{ ...cardOf(beside), id: "compare", size: "full" }] : []), ...(decide && wanted ? [{ ...cardOf(wanted), id: `decide-${decide}`, size: "full" }, ...cards.filter(c => c.type !== wanted.type)] : cards)];
  if (rounds.loading) return <Waiting />;
  if (rounds.trouble) return <Shown from={rounds}>{() => null}</Shown>;
  return <>{!edit ? <Card><div className="three">{asks.length ? <Pick label={D.decide} value={decide} set={setDecide} options={[["", D.everything], ...asks.map((c, n) => [String(n), c.label] as const)]} /> : null}{done.length ? <Pick label={D.data} value={pick} set={setPick} options={[["", D.newest], ...done.map(r => [r.id, nameOf(r)] as const)]} /> : null}{earlier || groups ? <Pick label={D.compare} value={compare} set={setCompare} options={[["", D.nothing], ...(earlier ? [["earlier", D.earlier] as const] : []), ...(groups ? [["groups", D.groups] as const] : [])]} /> : null}{saved.length > 1 ? <Pick label={D.which} value={base.id} set={setWhich} options={saved.map(l => [l.id, l.label] as const)} /> : null}</div>{saved.length ? null : <p className="quiet">{D.none}</p>}</Card> : null}<After work={work} />
    <div className="dash">{shown.map((c, n) => { const name = cardTitle(t, c); return <section key={c.id} className={`card${c.size === "full" ? " whole" : ""}`}><h2>{name}</h2>
      {edit ? <>{c.type === "note" ? <Field label={C.text} long value={c.text ?? ""} set={v => change(cards.map(x => (x === c ? { ...x, text: v } : x)))} /> : null}<Pick label={C.size} value={c.size ?? "half"} set={v => change(cards.map(x => (x === c ? { ...x, size: v } : x)))} options={[["half", C.half], ["full", C.full]]} /><Moves><Button disabled={!n} label={`${D.up}: ${name}`} onClick={() => change(cards.map((x, i) => (i === n - 1 ? c : i === n ? cards[n - 1]! : x)))}>{D.up}</Button><Button disabled={n === cards.length - 1} label={`${D.down}: ${name}`} onClick={() => change(cards.map((x, i) => (i === n + 1 ? c : i === n ? cards[n + 1]! : x)))}>{D.down}</Button><Button label={`${W.common.remove}: ${name}`} onClick={() => change(cards.filter(x => x !== c))}>{W.common.remove}</Button></Moves></>
        : <ShowCard p={p} t={t} card={c} round={at} picked={Boolean(pick)} link={link} />}</section>; })}</div>
    {edit ? <Card><Field label={C.label} value={edit.label} set={v => setEdit({ ...edit, label: v })} /><div className="split"><Pick label={C.add} value={next} set={setNext} options={all.map(c => [cardOf(c).id, c.label] as const)} /><Button onClick={() => { const c = all.find(x => cardOf(x).id === next) ?? all[0]; if (c) change([...cards, { ...cardOf(c), id: `${c.type}-${Date.now().toString(36)}`, size: "half" }]); }}>{C.add}</Button></div><Moves><Button main busy={work.busy} disabled={!edit.label.trim()} onClick={() => void work.run(async () => { const all = t.layouts ?? [], layouts = all.some(l => l.id === edit.id) ? all.map(l => (l.id === edit.id ? edit : l)) : [...all, edit]; await ask("layout.save", { project: p.id, version: t.version, layouts }); setEdit(null); await again(); return D.saved; })}>{W.common.save}</Button><Button onClick={() => setEdit(null)}>{W.common.cancel}</Button></Moves></Card>
      : <Moves><Print />{p.may.includes("setup") ? <Button onClick={() => setEdit(structuredClone(base))}>{D.arrange}</Button> : null}{p.may.includes("setup") && saved.length ? <Button onClick={() => setEdit({ ...suggested(p, t), id: `d-${Date.now().toString(36)}`, label: "" })}>{C.make}</Button> : null}</Moves>}</>;
}

// ---------- The step while a project is being set up ----------
function BuildStep({ t, edit }: { t: Template; edit(change: (t: Template) => Template): void }) {
  const p = useProject(), layouts = t.layouts ?? [], roles = t.organization?.roles ?? [], free = () => { let n = 1, id = "dashboard"; while (layouts.some(l => l.id === id)) id = `dashboard-${++n}`; return id; };
  return !p ? null : <Card><p>{C.lead}</p>{layouts.map(l => <details className="each" key={l.id}><summary><span className="title">{l.label}</span><span className="quiet">{count(l.cards.length, "card")}</span></summary><Field label={C.label} value={l.label} set={v => edit(x => ({ ...x, layouts: x.layouts!.map(o => (o.id === l.id ? { ...o, label: v } : o)) }))} />
    {roles.length ? <fieldset><legend>{C.for} <span className="hint">{C.forAll}</span></legend>{roles.map(r => <Tick key={r.id} on={l.for?.includes(r.id) === true} set={v => edit(x => ({ ...x, layouts: x.layouts!.map(o => (o.id === l.id ? { ...o, for: v ? [...(o.for ?? []), r.id] : (o.for ?? []).filter(f => f !== r.id) } : o)) }))}>{r.label}</Tick>)}</fieldset> : null}<List items={l.cards.map(c => cardTitle(t, c))} /><Moves><Button onClick={() => edit(x => ({ ...x, layouts: x.layouts!.filter(o => o.id !== l.id) }))}>{C.remove}</Button></Moves></details>)}
    <Moves><Button onClick={() => edit(x => ({ ...x, layouts: [...(x.layouts ?? []), suggested(p, x, free(), true)] }))}>{layouts.length ? C.make : C.start}</Button></Moves></Card>;
}

export default {
  pages: [{ id: "discover/dashboard", order: 100, path: true, open: p => ["comparisons", "team-reports", "totals"].some(x => p.may.includes(x)), show: x => <DashboardPage {...x} /> }],
  cards: [{ type: "summary", order: 0, open: () => true, show: x => <Summary {...x} /> }, { type: "note", order: 140, onlyAsked: true, open: () => true, show: ({ card }) => <p>{card.text ?? ""}</p> }],
  slots: { "build.dashboard": BuildStep },
  words: { pages, cards },
} satisfies PartApp;

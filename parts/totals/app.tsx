// Totals by group, with no names. A hidden group says so.
import { useState } from "react";
import { compareGroups, scaleOf } from "../../engine/src/index.ts";
import type { Breakdown, Template } from "../../engine/src/index.ts";
import { Bar, Card, Moves, Pick, Print, round, Say, Shown, Status, useAsk, W } from "../../app/src/part.tsx";
import type { CardProps, PageProps, PartApp } from "../../app/src/part.tsx";
import { cards, D, pages } from "./words.ts";

const one = (n: number) => String(round(n, 1)), pct = (n: number) => `${round(n)}%`;
function TotalsView({ totals, max, shown = one }: { totals: Breakdown & { leftOut?: boolean }; max: number; shown?: (n: number) => string }) {
  const T = D.totals, open = totals.splits.filter(s => s.shown), [by, setBy] = useState(open[0]?.by ?? ""), names = open.find(s => s.by === by)?.groups.filter(g => "average" in g).map(g => g.name) ?? [], [a, setA] = useState(names[0] ?? ""), [b, setB] = useState(names[1] ?? ""), x = by && a && b && a !== b ? compareGroups(totals, by, a, b) : null;
  const out = totals.leftOut ? <Say kind="watch">{T.leftOut}</Say> : null;
  if (!totals.everyone) return <>{out}<Card><p>{T.none}</p></Card></>;
  return <>{out}<Card cls="chosen" title={T.all}><p className="number">{shown(totals.everyone.average)}</p><p>{shown === one ? T.rating(one(max)) : T.percent}</p><p>{W.discover.people(totals.everyone.count)}</p></Card>{totals.splits.map(s => <Card key={s.by} title={T.by(s.by)}>{s.shown ? s.groups.map(g => ("average" in g ? <Bar key={g.name} label={`${g.name} (${g.count})`} value={g.average} max={max} shown={shown(g.average)} /> : <p key={g.name}>{g.name}: <Status kind="none">{W.discover.hidden}</Status></p>)) : <p>{T.hiddenSplit}</p>}</Card>)}
    {names.length > 1 ? <Card title={T.compare}>{open.length > 1 ? <Pick label={W.rounds.by} value={by} set={v => { setBy(v); const n = open.find(s => s.by === v)?.groups.filter(g => "average" in g).map(g => g.name) ?? []; setA(n[0] ?? ""); setB(n[1] ?? ""); }} options={open.map(s => [s.by, s.by] as const)} /> : null}<div className="two even"><Pick label={T.one} value={a} set={setA} options={names.map(n => [n, n] as const)} /><Pick label={T.other} value={b} set={setB} options={names.map(n => [n, n] as const)} /></div>{x ? x.shown ? <p><strong>{Math.abs(x.gap) < 0.05 ? T.same : x.gap > 0 ? T.gap(a, b, one(x.gap)) : T.gap(b, a, one(-x.gap))}</strong></p> : <p>{T.cant}</p> : null}</Card> : null}<p className="quiet">{T.moves}</p></>;
}
const totalsMax = (t: Template) => (t.comparison ? Math.max(1, ...(t.items ?? []).flatMap(i => (scaleOf(t, i)?.options ?? []).map(o => o.points ?? 0))) : 100);
function TotalsPage({ p }: PageProps) { const data = useAsk<Breakdown>("totals.read", { project: p.id }); return <Shown from={data}>{d => <><TotalsView totals={d} max={totalsMax(p.kit)} shown={p.kit.comparison ? one : pct} /><Moves><Print /></Moves></>}</Shown>; }
function TotalsCard({ p, t }: CardProps) { const data = useAsk<Breakdown>("totals.read", { project: p.id }); return <Shown from={data}>{d => <TotalsView totals={d} max={totalsMax(t)} shown={t.comparison ? one : pct} />}</Shown>; }

export default {
  pages: [{ id: "discover/totals", order: 70, open: p => p.may.includes("totals"), show: x => <TotalsPage {...x} /> }],
  cards: [{ type: "totals", order: 80, use: "groups", open: () => true, show: x => <TotalsCard {...x} /> }],
  words: { pages, cards },
} satisfies PartApp;

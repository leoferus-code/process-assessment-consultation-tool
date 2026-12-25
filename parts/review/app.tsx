// What needs you, and totals about the plans for people who may see no names.
import { useState } from "react";
import { Bar, Button, Card, Go, Moves, niceDate, Shown, Status, useAsk, useProject } from "../../app/src/part.tsx";
import type { PageProps, PartApp } from "../../app/src/part.tsx";
import type { LeadersView, Shown as Numbers } from "./leaders.ts";
import type { Line } from "./queue.ts";
import { pages, R, REASON } from "./words.ts";

const FIRST = 5, reviews = (may: string[]) => may.some(x => ["comparisons", "coaching", "team-reports", "plan:manage"].includes(x));
const Repeats = ({ project, quiet }: { project: string; quiet?: boolean }) => { const d = useAsk<{ repeats: { title: string; type: string; atLeast: number; places: string[] }[] }>("review.repeats", { project }); return <Shown from={d}>{({ repeats }) => quiet && !repeats.length ? null : <Card title={R.repeats}><p>{R.repeatsMore}</p>{repeats.length ? <ul className="plain">{repeats.map((r, n) => <li className="block" key={n}><strong>{r.title}</strong>, {r.type}<br />{R.atLeast(r.atLeast, r.places)}</li>)}</ul> : <p className="quiet">{R.noRepeats}</p>}</Card>}</Shown>; };
function Queue({ p, link }: PageProps) {
  const d = useAsk<{ lines: Line[] }>("review.queue", { project: p.id }), [all, setAll] = useState(false);
  return <Shown from={d}>{({ lines }) => lines.length ? <Card title={R.first(lines.length)}><ol className="needs">{(all ? lines : lines.slice(0, FIRST)).map(l => { const [first, ...more] = l.reasons, r = REASON[first!]; return <li key={l.about}><p><Status kind={r[0]}>{r[1]}</Status>{l.since ? <span className="quiet"> {R.since(niceDate(l.since))}</span> : null}</p><p><strong>{l.title}</strong></p>{more.length ? <p className="quiet">{R.also} {more.map(x => REASON[x][1].toLowerCase()).join(", ")}</p> : null}<Moves><a className="button" href={link(l.opens)} aria-label={`${r[2]}: ${l.title}`}>{r[2]}</a></Moves></li>; })}</ol>{lines.length > FIRST ? <Moves><Button onClick={() => setAll(!all)}>{all ? R.fewer : R.others(lines.length - FIRST)}</Button></Moves> : null}</Card> : <Card title={R.none}><p>{R.noneMore}</p></Card>}</Shown>;
}
const Two = ({ v }: { v: Numbers }) => <><Bar label={R.finished} value={v.finished} /><Bar label={R.better} value={v.improved} /></>;
function Leaders({ p }: PageProps) {
  const d = useAsk<{ view: LeadersView | null; taken: string | null }>("review.leaders", { project: p.id });
  return <><Shown from={d}>{({ view, taken }) => !view?.everyone ? <Card title={R.no}><p>{R.noMore}</p></Card> : <><Card title={pages["discover/leaders"]!.tab} cls="chosen"><Two v={view.everyone} /><p>{R.of(view.everyone.people)}</p><p>{R.apart}</p></Card>
    {view.splits.filter(s => s.groups.some(g => "people" in g)).map(s => <Card key={s.by} title={R.by(s.by)}>{s.groups.map(g => <div className="block" key={g.name}><h3>{g.name}</h3>{"people" in g ? <Two v={g} /> : <p><Status kind="none">{R.hidden}</Status></p>}</div>)}</Card>)}<p className="quiet">{taken ? `${R.asOf(niceDate(taken))} ` : ""}{R.why}</p></>}</Shown><Repeats project={p.id} /></>;
}
function Home({ project }: { project: string }) { const p = useProject(), d = useAsk<{ lines: Line[] }>("review.queue", p && reviews(p.may) ? { project } : null), l = d.data?.lines; return l?.length ? <Card title={R.first(l.length)}><p><Status kind={REASON[l[0]!.reasons[0]!][0]}>{REASON[l[0]!.reasons[0]!][1]}</Status> {l[0]!.title}</p><Moves><Go to={`#/p/${project}/act/review`}>{R.go}</Go></Moves></Card> : null; }
export default {
  pages: [{ id: "act/review", order: 1, next: () => "act/plan", open: p => reviews(p.may), show: x => <><Queue {...x} />{x.p.may.includes("coaching") ? <Repeats project={x.p.id} quiet /> : null}</> }, { id: "discover/leaders", order: 75, open: p => p.may.includes("totals"), show: x => <Leaders {...x} /> }],
  slots: { "home.due": { order: 1, show: Home } }, words: { pages },
} satisfies PartApp;

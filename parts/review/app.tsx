// What needs you, and totals about the plans for people who may see no names.
import { useState } from "react";
import { Button, Card, Go, Moves, niceDate, Shown, Status, TooSlow, useAsk, useProject } from "../../app/src/part.tsx";
import type { PageProps, PartApp } from "../../app/src/part.tsx";
import type { LeadersView, Level } from "./leaders.ts";
import type { Line } from "./queue.ts";
import { LEVEL, pages, R, REASON } from "./words.ts";

const FIRST = 5, reviews = (may: string[]) => may.some(x => ["comparisons", "coaching", "team-reports", "plan:manage"].includes(x));
const Repeats = ({ project }: { project: string }) => { const d = useAsk<{ repeats: { title: string; type: string; people: number; places: string[] }[]; slow: string[] }>("review.repeats", { project }); return d.data?.slow.length ? <Card title={R.repeats}><TooSlow parts={d.data.slow} again={d.again} /></Card> : d.data?.repeats.length ? <Card title={R.repeats}><p>{R.repeatsMore}</p><ul className="plain">{d.data.repeats.map((r, n) => <li className="block" key={n}><strong>{r.title}</strong>, {r.type}<br />{R.howOften(r.people, r.places)}</li>)}</ul></Card> : null; };
interface Waits { lines: Line[]; slow: string[] }
function Queue({ p, link }: PageProps) {
  const d = useAsk<Waits>("review.queue", { project: p.id }), [all, setAll] = useState(false);
  return <Shown from={d}>{({ lines, slow }) => <><TooSlow parts={slow} again={d.again} />{lines.length ? <Card title={R.first(lines.length)}><ol className="needs">{(all ? lines : lines.slice(0, FIRST)).map(l => { const [first, ...more] = l.reasons, r = REASON[first!]; return <li key={l.about}><p><Status kind={r[0]}>{r[1]}</Status>{l.due ? <span className="quiet"> {R.due(niceDate(l.due), first === "late")}</span> : l.since ? <span className="quiet"> {R.since(niceDate(l.since))}</span> : null}</p><p><strong>{l.title}</strong></p>{more.length ? <p className="quiet">{R.also} {more.map(x => REASON[x][1].toLowerCase()).join(", ")}</p> : null}<Moves><a className="button" href={link(l.opens)} aria-label={`${r[2]}: ${l.title}`}>{r[2]}</a></Moves></li>; })}</ol>{lines.length > FIRST ? <Moves><Button onClick={() => setAll(!all)}>{all ? R.fewer : R.others(lines.length - FIRST)}</Button></Moves> : null}</Card> : slow.length ? null : <Card title={R.none}><p>{R.noneMore}</p></Card>}</>}</Shown>;
}
const One = ({ title, level }: { title: string; level: Level }) => <div><h3>{title}</h3><p className="level">{LEVEL[level][1]}</p><ol className="steps3" aria-hidden="true">{(["few", "half", "most"] as const).map(l => <li key={l} className={l === level ? "on" : ""} />)}</ol></div>;
function Leaders({ p }: PageProps) {
  const d = useAsk<{ view: LeadersView | null; taken: string | null; still: boolean; slow: string[] }>("review.leaders", { project: p.id });
  return <Shown from={d}>{({ view, taken, still, slow }) => <><TooSlow parts={slow} again={d.again} />{view ? <Card title={pages["discover/leaders"]!.tab} cls="chosen"><div className="grid wide"><One title={R.finished} level={view.done} /><One title={R.better} level={view.better} /></div><p>{R.apart}</p>{taken ? <p className="quiet">{R.asOf(niceDate(taken))}</p> : null}</Card> : <Card title={R.no}><p>{R.noMore}</p></Card>}{still ? <p>{R.still}</p> : view ? <p className="quiet">{R.why}</p> : null}</>}</Shown>;
}
function Home({ project }: { project: string }) { const p = useProject(), d = useAsk<Waits>("review.queue", p && reviews(p.may) ? { project } : null), l = d.data?.lines, slow = d.data?.slow; return !l?.length && slow?.length ? <TooSlow parts={slow} again={d.again} /> : l?.length ? <Card title={R.first(l.length)}><p><Status kind={REASON[l[0]!.reasons[0]!][0]}>{REASON[l[0]!.reasons[0]!][1]}</Status> {l[0]!.title}</p><TooSlow parts={slow} again={d.again} /><Moves><Go to={`#/p/${project}/act/review`}>{R.go}</Go></Moves></Card> : null; }
export default {
  pages: [{ id: "act/review", order: 1, next: () => "act/plan", open: p => reviews(p.may), show: x => <><Queue {...x} />{x.p.may.includes("coaching") ? <Repeats project={x.p.id} /> : null}</> }, { id: "discover/leaders", order: 75, open: p => p.may.includes("totals"), show: x => <Leaders {...x} /> }],
  slots: { "home.due": { order: 1, show: Home } }, words: { pages },
} satisfies PartApp;

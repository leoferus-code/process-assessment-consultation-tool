// Everybody's answers together, for questions without a score. This page is part of the base, so a project always has a way to see its answers.
import type { AnswerFacts, Template } from "../../../engine/src/index.ts";
import { useAsk } from "../api.ts";
import { Bar, Card, Go, Moves, round, Shown, Status, Waiting } from "../pieces.tsx";
import { PAGES } from "../pages.tsx";
import type { PageProps } from "../pages.tsx";
import { filled, OWN, Slot } from "../part.tsx";
import { Empty, Export, isTwoSided, nameOf, PickRound, Print, useKit, useRound } from "../results.tsx";
import { W } from "../words.ts";

const D = W.discover, one = (n: number) => String(round(n, 1));
export function AnswersView({ t, facts }: { t: Template; facts: AnswerFacts }) {
  const A = D.answers, Q = W.build.ask;
  if (!facts.columns.length) return <Card title={D.hidden}><p>{D.hiddenPeople(facts.hidden)}</p></Card>;
  return <><Card cls="chosen"><p className="number">{D.people(facts.count)}</p><p>{A.lead}</p>{facts.hidden ? <p>{D.hiddenPeople(facts.hidden)}</p> : null}</Card>{facts.items.map(i => { const q = t.items?.find(x => x.id === i.id); return <Card key={i.id} title={q?.text}>{!i.everyone ? <p><Status kind="none">{D.hidden}</Status> {D.hiddenWhy}</p> : <>{i.everyone.counts ? i.everyone.counts.map(c => <Bar key={String(c.value)} label={c.label} value={c.count} max={i.everyone!.answered} shown={String(c.count)} />) : <p className="number">{i.everyone.average === null ? A.answered(i.everyone.answered) : `${A.average(one(i.everyone.average))}${q?.unit ? ` ${q.unit}` : ""}`}</p>}<p className="quiet">{A.answered(i.everyone.answered)}{q?.type === "many" ? `. ${Q.kinds.many}` : ""}{q?.type === "date" ? `. ${A.date}` : ""}</p>
    {facts.columns.length > 1 ? <details><summary>{D.byGroup}</summary>{facts.columns.map((c, n) => { const x = i.columns[n]; return <div key={n}><h3>{c.names.join(" + ")}</h3>{!x ? <Status kind="none">{D.hidden}</Status> : x.counts ? x.counts.map(o => <Bar key={String(o.value)} label={o.label} value={o.count} max={x.answered} shown={String(o.count)} />) : <p>{x.average === null ? A.answered(x.answered) : A.average(one(x.average))}</p>}</div>; })}</details> : null}</>}</Card>; })}{t.items?.some(i => i.type === "text") ? <p className="quiet">{A.words}</p> : null}</>;
}
function AnswersPage({ p, arg, link }: PageProps) {
  const { rounds, list, at } = useRound(p, arg, r => r.released !== null && !r.stopped), data = useAsk<{ facts: AnswerFacts | null; version: string }>("answers.read", at ? { collection: at.id } : null), kit = useKit(p, at), waiting = (rounds.data ?? []).filter(r => !r.released && !r.stopped);
  return <Shown from={rounds}>{() => at ? <><PickRound list={list} at={at} to={v => link("discover/answers", v)} /><Shown from={data}>{d => d.facts ? !kit ? <Waiting /> : <><AnswersView t={kit} facts={d.facts} /><Moves><Print /><Export name={nameOf(at)} rows={() => [[W.build.ask.text, W.build.ask.choice, D.everyone], ...d.facts!.items.flatMap(i => (i.everyone?.counts ? i.everyone.counts.map(c => [kit.items?.find(q => q.id === i.id)?.text, c.label, c.count]) : [[kit.items?.find(q => q.id === i.id)?.text, "", i.everyone ? i.everyone.average ?? i.everyone.answered : D.hidden]]))]} /></Moves><Slot name="result.keep" about={{ collection: at.id, kind: "answers", name: nameOf(at) }} /></> : <Empty />}</Shown></> : <Empty>{waiting.length ? `${D.stillOpen}. ${D.stillOpenMore}` : null}<br /><Go to={link("collect")}>{waiting.length ? W.rounds.close : D.ask}</Go></Empty>}</Shown>;
}
OWN.push({ place: "report.answers", show: ({ t, result }: { t: Template; result: { facts: AnswerFacts | null } }) => (result.facts ? <AnswersView t={t} facts={result.facts} /> : <Empty />) });
PAGES.push({ id: "discover/answers", order: 50, path: true, open: p => !isTwoSided(p) && p.may.includes("team-reports") && !filled("answers.instead", { t: p.kit }, p), show: x => <AnswersPage {...x} /> });

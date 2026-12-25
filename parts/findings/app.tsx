// What stands out in a round, and how PACT knows. What is known and what is guessed never share a line.
import { useState } from "react";
import { After, ask, Button, Card, Empty, Field, Go, List, Moves, Pick, PickRound, Print, Shown, Slot, Status, Sure, useAsk, useDo, useRound, W } from "../../app/src/part.tsx";
import type { CardProps, PageProps, PartApp } from "../../app/src/part.tsx";
import type { Explained } from "./finding.ts";
import { ABOUT, F, MISSING, pages, STATE, WARNING, wordFor } from "./words.ts";

type One = Explained & { id: string; title: string; says: string; saved: boolean };
interface Listed { out: boolean; write: boolean; findings: One[]; sources: { id: string; title: string }[] }
const FIRST = 5;
function howMany(f: One): string { const e = f.known.evidence; return !e ? "" : e.sides ? F.sides(e.sides) : f.known.cites.length && e.answered === 1 && !e.section && !e.groups ? F.one : `${e.answered === null ? F.unknown : F.people(e.answered)}.${e.needs ? ` ${F.needs(e.needs)}` : ""}`; }
const Told = ({ f, short }: { f: One; short: boolean }) => <><p><Status kind={STATE[f.known.state][0]}>{STATE[f.known.state][1]}</Status> <span className="quiet">{ABOUT[f.known.about]}{f.known.finding ? `: ${wordFor(f.known)}` : ""}</span></p>
  <dl><div><dt>{F.seen}</dt><dd>{f.says}</dd></div>{f.known.evidence ? <div><dt>{f.known.evidence.sides ? F.bothSaid : F.answered}</dt><dd>{howMany(f)}</dd></div> : null}
    {!short && f.known.rule ? <div><dt>{F.rule}</dt><dd>{f.known.rule.explain || F.ownRule} <span className="quiet">{F.version(f.known.version)}</span></dd></div> : null}
    {f.sources.length ? <div><dt>{F.source}</dt><dd>{f.sources.map((s, n) => <span key={n}>{n ? "; " : ""}{s.link ? <a href={s.link} target="_blank" rel="noreferrer">{s.title}</a> : s.title}{s.where ? `, ${s.where}` : ""}</span>)}</dd></div> : null}</dl>
  {f.warnings.map((w, n) => <p key={n}><Status kind="watch">{w.title}</Status> {WARNING[w.warning]}</p>)}
  {f.guesses.length ? <div className="say"><p><strong>? {F.guess}.</strong> {F.guessMore}</p><List items={f.guesses} /></div> : null}
  {!short && f.missing.length ? <div className="say watch"><p><strong>! {F.missing}</strong></p><List items={f.missing.map(m => MISSING[m])} /></div> : null}
  {f.next && (!short || f.next.usable) ? <p><strong>{F.next}.</strong> {f.next.text}</p> : null}</>;

function AddSource({ project, f, sources, done }: { project: string; f: One; sources: Listed["sources"]; done(): Promise<void> }) {
  const [source, setSource] = useState(sources[0]?.id ?? ""), [where, setWhere] = useState(""), work = useDo();
  return <details className="gap"><summary>{F.addSource}</summary>{sources.length ? <><Pick label={F.from} value={source} set={setSource} options={sources.map(s => [s.id, s.title] as const)} /><Field label={F.where} hint={F.whereHint} value={where} set={setWhere} /><After work={work} /><Moves><Button busy={work.busy} onClick={() => void work.run(async () => { await ask("findings.source", { project, finding: f.id, source, ...(where.trim() ? { where } : {}) }); await done(); return F.sourceSaved; })}>{F.addSource}</Button></Moves></> : <p>{F.noSources}</p>}</details>;
}
function Write({ p, id, sources, done, stop }: { p: PageProps["p"]; id: string; sources: Listed["sources"]; done(): Promise<void>; stop(): void }) {
  const [v, setV] = useState({ observation: "", guess: "", item: "", answered: "", next: "", source: "", where: "" }), work = useDo(), put = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  return <Card title={F.write} cls="chosen"><p>{F.writeMore}</p><form onSubmit={e => { e.preventDefault(); void work.run(async () => { await ask("findings.save", { collection: id, ...Object.fromEntries(Object.entries(v).filter(([k, x]) => x.trim() && k !== "answered")), ...(/^\d+$/.test(v.answered.trim()) ? { answered: Number(v.answered) } : {}) }); await done(); stop(); }); }}>
    <Field label={F.what} hint={F.whatHint} value={v.observation} set={put("observation")} long rows={3} required /><Field label={F.why} hint={F.whyHint} value={v.guess} set={put("guess")} long />
    <Pick label={F.about} value={v.item} set={put("item")} options={[["", F.noQuestion], ...(p.kit.items ?? []).map(q => [q.id, (q.text ?? q.id).slice(0, 90)] as const)]} /><Field label={F.many} hint={F.manyHint} value={v.answered} set={put("answered")} mode="numeric" />
    <Field label={F.step} hint={W.common.optional} value={v.next} set={put("next")} long />{v.next.trim() ? sources.length ? <><Pick label={F.from} value={v.source} set={put("source")} options={[["", F.noFrom], ...sources.map(s => [s.id, s.title] as const)]} />{v.source ? <Field label={F.where} hint={F.whereHint} value={v.where} set={put("where")} /> : null}</> : <p className="quiet">{F.noSources}</p> : null}
    <After work={work} /><Moves><Button main submit busy={work.busy} disabled={!v.observation.trim()}>{F.save}</Button><Button onClick={stop}>{W.common.cancel}</Button></Moves></form></Card>;
}
function Findings({ p, arg, link }: PageProps) {
  const { rounds, list, at } = useRound(p, arg, r => r.released !== null && !r.stopped), data = useAsk<Listed>("findings.list", at ? { collection: at.id } : null), [writing, setWriting] = useState(false), [all, setAll] = useState(false), [reader, setReader] = useState("full"), work = useDo(), short = reader === "short";
  return <Shown from={rounds}>{() => !at ? <Empty>{F.closed} <Go to={link("collect")}>{W.discover.ask}</Go></Empty> : <><div className="split"><PickRound list={list} at={at} to={v => link("discover/findings", v)} /><Pick label={F.reader} value={reader} set={setReader} options={[["full", F.full], ["short", F.short]]} /></div>
    <Shown from={data}>{d => { const fit = short ? d.findings.filter(f => f.known.state === "found") : d.findings, shown = all ? fit : fit.slice(0, FIRST); return <>
      {writing ? <Write p={p} id={at.id} sources={d.sources} done={data.again} stop={() => setWriting(false)} /> : <Moves>{d.write ? <Button main onClick={() => setWriting(true)}>{F.write}</Button> : null}<Print /></Moves>}<After work={work} />
      {fit.length ? <div className="stacked">{shown.map(f => <Card key={f.id} title={f.title}><Told f={f} short={short} /><Slot name="finding.actions" about={{ project: p.id, finding: { id: f.id, observation: f.says, item: f.known.evidence?.item ?? null, collection: at.id } }} />
        {d.write && f.saved && f.next && !f.next.usable ? <AddSource project={p.id} f={f} sources={d.sources} done={data.again} /> : null}{d.write && f.saved ? <Sure ask={F.dropAsk} yes={F.dropYes} onYes={() => void work.run(async () => { await ask("findings.drop", { project: p.id, finding: f.id }); await data.again(); })}>{F.drop}</Sure> : null}</Card>)}</div> : <Card title={F.none}><p>{F.noneMore}</p></Card>}
      {fit.length > FIRST ? <Moves><Button onClick={() => setAll(!all)}>{all ? F.fewer : F.all(fit.length)}</Button></Moves> : null}</>; }}</Shown></>}</Shown>;
}
function FindingsCard({ p, round, link }: CardProps) {
  const d = useAsk<Listed>("findings.list", round ? { collection: round.id } : null);
  return round ? <Shown from={d}>{x => { const found = x.findings.filter(f => f.known.state === "found"); return found.length ? <><ul className="plain">{found.slice(0, 3).map(f => <li className="block" key={f.id}><strong>{f.title}</strong><br />{f.says}</li>)}</ul>{found.length > 3 ? <p className="quiet">{F.more(found.length - 3)}</p> : null}<Moves><Go to={link("discover/findings", round.id)}>{pages["discover/findings"]!.next![0]}</Go></Moves></> : <p>{F.none}</p>; }}</Shown> : <p className="quiet">{W.part.emptyCard}</p>;
}
const sees = (may: string[]) => may.some(x => ["comparisons", "coaching", "own-comparison", "own-coaching", "team-reports"].includes(x));
export default {
  pages: [{ id: "discover/findings", order: 15, path: true, open: p => sees(p.may), show: x => <Findings {...x} /> }],
  cards: [{ type: "findings", order: 15, size: "full", open: () => true, show: x => <FindingsCard {...x} /> }],
  words: { pages, cards: { findings: "What stands out" } },
} satisfies PartApp;

// What stands out in a round, and how PACT knows. What is known and what is guessed never share a line.
import { useState } from "react";
import { After, ask, Button, Card, Empty, Field, Go, Moves, nameOf, Pick, PickRound, Shown, Slot, Status, Sure, Tick, useAsk, useDo, useRound, W } from "../../app/src/part.tsx";
import type { CardProps, PageProps, PartApp } from "../../app/src/part.tsx";
import type { Explained } from "./finding.ts";
import { ABOUT, CHECK, F, MISSING, pages, SIGN, signOf, WARNING, wordFor } from "./words.ts";

type One = Explained & { id: string; title: string; says: string; saved: boolean; checks?: { id: string; done: boolean }[] };
interface Listed { out: boolean; write: boolean; ratings: boolean; findings: One[]; sources: { id: string; title: string }[] }
const FIRST = 3;
// Everything about one question is one card, also when it stands out for two reasons.
function byQuestion(list: One[]): One[][] { const out = new Map<string, One[]>(); for (const f of list) { const e = f.known.evidence, k = f.known.by !== "pact" || f.known.about === "words" ? f.id : e?.item ?? e?.section ?? f.id; out.set(k, [...(out.get(k) ?? []), f]); } const n = (l: One[]) => Object.keys(SIGN).indexOf(signOf(l.map(f => f.known))); return [...out.values()].map((l, at) => ({ l, at })).sort((a, b) => n(a.l) - n(b.l) || a.at - b.at).map(x => x.l); }
const howMany = (f: One): string => { const e = f.known.evidence; return !e || e.sides ? "" : e.answered === 1 && e.item && !e.unit ? F.one : `${e.answered === null ? F.unknown : F.people(e.answered)}.${e.needs ? ` ${F.needs(e.needs)}` : ""}`; };
function Why({ list }: { list: One[] }) {
  return <details><summary>{F.whyShown}</summary>{list.map(f => <div className="block" key={f.id}>{f.known.finding ? <p>{ABOUT[f.known.about]}. {F.called} "{wordFor(f.known)}".</p> : null}{howMany(f) ? <p>{F.answered}: {howMany(f)}</p> : null}{f.missing.map(m => <p key={m}>! {MISSING[m]}</p>)}{f.known.rule?.explain ? <p className="quiet">{F.fullRule} {f.known.rule.explain}</p> : null}
    {f.sources.map((s, n) => <p key={n}><strong>{F.source}:</strong> {s.link ? <a href={s.link} target="_blank" rel="noreferrer">{s.title}</a> : s.title}{s.where ? `, ${s.where}` : ""}</p>)}{f.warnings.map((w, n) => <p key={n}><Status kind="watch">{w.title}</Status> {WARNING[w.warning]}</p>)}</div>)}<p className="quiet">{F.version(list[0]!.known.version)}</p></details>;
}

function AddSource({ project, f, sources, done }: { project: string; f: One; sources: Listed["sources"]; done(): Promise<void> }) {
  const [source, setSource] = useState(sources[0]?.id ?? ""), [where, setWhere] = useState(""), work = useDo();
  return <details className="gap"><summary>{F.addSource}</summary>{sources.length ? <><Pick label={F.from} value={source} set={setSource} options={sources.map(s => [s.id, s.title] as const)} /><Field label={F.where} hint={F.whereHint} value={where} set={setWhere} /><After work={work} /><Moves><Button busy={work.busy} onClick={() => void work.run(async () => { await ask("findings.source", { project, finding: f.id, source, ...(where.trim() ? { where } : {}) }); await done(); return F.sourceSaved; })}>{F.saveSource}</Button></Moves></> : <p>{F.noSources}</p>}</details>;
}
function Write({ p, id, sources, done, stop }: { p: PageProps["p"]; id: string; sources: Listed["sources"]; done(): Promise<void>; stop(): void }) {
  const [v, setV] = useState({ observation: "", guess: "", item: "", answered: "", next: "", source: "", where: "" }), work = useDo(), put = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  return <Card title={F.write} cls="chosen"><p>{F.writeMore}</p><form onSubmit={e => { e.preventDefault(); void work.run(async () => { await ask("findings.save", { collection: id, ...Object.fromEntries(Object.entries(v).filter(([k, x]) => x.trim() && k !== "answered")), ...(/^\d+$/.test(v.answered.trim()) ? { answered: Number(v.answered) } : {}) }); await done(); stop(); }); }}>
    <Field label={F.what} hint={F.whatHint} value={v.observation} set={put("observation")} long rows={3} required /><Field label={F.why} hint={F.whyHint} value={v.guess} set={put("guess")} long />
    <Pick label={F.about} value={v.item} set={put("item")} options={[["", F.noQuestion], ...(p.kit.items ?? []).map(q => [q.id, (q.text ?? q.id).slice(0, 90)] as const)]} /><Field label={F.many} hint={F.manyHint} value={v.answered} set={put("answered")} mode="numeric" />
    <Field label={F.step} hint={W.common.optional} value={v.next} set={put("next")} long />{v.next.trim() ? sources.length ? <><Pick label={F.from} value={v.source} set={put("source")} options={[["", F.noFrom], ...sources.map(s => [s.id, s.title] as const)]} />{v.source ? <Field label={F.where} hint={F.whereHint} value={v.where} set={put("where")} /> : null}</> : <p className="quiet">{F.noSources}</p> : null}
    <After work={work} /><Moves><Button main submit busy={work.busy} disabled={!v.observation.trim()}>{F.save}</Button><Button onClick={stop}>{W.common.cancel}</Button></Moves></form></Card>;
}
function OneCard({ p, list, place, d, at, again }: { p: PageProps["p"]; list: One[]; place: number; d: Listed; at: string; again(): Promise<void> }) {
  const work = useDo(), f = list[0]!, kind = signOf(list.map(x => x.known)), sign = SIGN[kind], next = list.find(x => x.next?.usable)?.next, waits = list.find(x => x.next && !x.next.usable), guesses = list.flatMap(x => x.guesses), mine = d.write && f.saved && f.known.by !== "pact", why = [...new Set(list.flatMap(x => x.known.rule?.short || []))];
  return <Card title={`${place}. ${f.title}`}><p><Status kind={sign[0]}>{sign[1]}</Status></p><p className="seen">{f.says}</p>{why.length ? <p><strong>{F.because}</strong> {why.join(" ")}</p> : null}
    {next ? <p><strong>{F.next}:</strong> {next.text}</p> : null}{waits ? <p><strong>{F.next}:</strong> {waits.next!.text}<br /><span className="status-watch">! {F.mustSource}</span></p> : null}{guesses.length ? <p><strong>? {F.guess}:</strong> {guesses.join("; ")}</p> : null}
    {f.checks && d.write ? <fieldset className="gap"><legend>{F.confirm}</legend>{f.checks.map(c => <Tick key={c.id} on={c.done} set={on => void work.run(async () => { await ask("findings.confirm", { project: p.id, finding: f.id, check: c.id, on }); await again(); })}>{CHECK[c.id] ?? c.id.replaceAll("-", " ")}</Tick>)}</fieldset> : null}
    {kind === "note" || kind === "check-first" ? null : <Slot name="finding.actions" about={{ project: p.id, finding: { id: (list.find(x => x.next) ?? f).id, ids: list.map(x => x.id), observation: f.says, item: f.known.evidence?.item ?? null, collection: at } }} />}{mine && waits ? <AddSource project={p.id} f={waits} sources={d.sources} done={again} /> : null}<Why list={list} />
    {mine ? <Sure ask={F.dropAsk} yes={F.dropYes} onYes={() => void work.run(async () => { await ask("findings.drop", { project: p.id, finding: f.id }); await again(); })}>{F.drop}</Sure> : null}<After work={work} /></Card>;
}
function Findings({ p, arg, link }: PageProps) {
  const { rounds, list, at: first } = useRound(p, arg, r => r.released !== null && !r.stopped), count = useAsk<{ rounds: { id: string; urgent: number }[] }>("findings.rounds", { project: p.id }), urgent = (id: string) => count.data?.rounds.find(r => r.id === id)?.urgent ?? 0;
  // Without a choice, the round with the most urgent findings opens. When nobody can count them, the newest one does.
  const chosen = list.some(r => r.id === arg[0]), at = chosen || !count.data ? first : [...list].sort((a, b) => urgent(b.id) - urgent(a.id))[0], ready = chosen || count.data !== null || count.trouble !== null, others = list.filter(r => r.id !== at?.id && urgent(r.id) > 0), data = useAsk<Listed>("findings.list", ready && at ? { collection: at.id } : null), [writing, setWriting] = useState(false), [all, setAll] = useState(false);
  return <Shown from={rounds}>{() => !at ? <Empty>{F.closed} <Go to={link("collect")}>{W.discover.ask}</Go></Empty> : <><PickRound list={list} at={at} to={v => link("discover/findings", v)} />{others.length ? <p>{F.elsewhere(others.reduce((s, r) => s + urgent(r.id), 0), others.length)} {others.slice(0, 3).map(r => <a key={r.id} href={link("discover/findings", r.id)}>{nameOf(r)}</a>).flatMap((x, n) => (n ? [", ", x] : [x]))}{others.length > 3 ? F.andMore(others.length - 3) : ""}.</p> : null}
    <Shown from={data}>{d => { const cards = byQuestion(d.findings), shown = all ? cards : cards.slice(0, FIRST), signs = [...new Set(cards.map(l => signOf(l.map(f => f.known))))]; return <>{d.ratings ? null : <p className="quiet">{F.noRatings}</p>}
      {writing ? <Write p={p} id={at.id} sources={d.sources} done={async () => { setAll(true); await data.again(); }} stop={() => setWriting(false)} /> : null}
      {cards.length ? <><ul className="signs" aria-label={F.legend}>{(Object.keys(SIGN) as (keyof typeof SIGN)[]).filter(k => signs.includes(k)).map(k => <li key={k}><Status kind={SIGN[k][0]}>{SIGN[k][1]}</Status> {SIGN[k][2]}</li>)}</ul><div className="stacked">{shown.map((l, n) => <OneCard key={l[0]!.id} p={p} list={l} place={n + 1} d={d} at={at.id} again={data.again} />)}</div></> : <Card title={F.none}><p>{F.noneMore}</p></Card>}
      <Moves>{cards.length > FIRST ? <Button onClick={() => setAll(!all)}>{all ? F.fewer : F.others(cards.length - FIRST)}</Button> : null}{d.write && !writing ? <Button main onClick={() => { setWriting(true); scrollTo(0, 0); }}>{F.write}</Button> : null}</Moves>
      {cards.length ? <Moves><Button onClick={() => { setAll(true); setTimeout(() => { document.querySelectorAll("main details").forEach(x => { (x as HTMLDetailsElement).open = true; }); print(); }, 80); }}>{F.printAll}</Button><Button onClick={() => { document.querySelectorAll("main details").forEach(x => { (x as HTMLDetailsElement).open = false; }); setTimeout(() => print(), 50); }}>{F.printShort}</Button></Moves> : null}{cards.length ? <Slot name="findings.end" about={{ project: p.id, collection: at.id }} /> : null}</>; }}</Shown></>}</Shown>;
}
function FindingsCard({ round, link }: CardProps) {
  const d = useAsk<Listed>("findings.list", round ? { collection: round.id } : null);
  return round ? <Shown from={d}>{x => { const cards = byQuestion(x.findings); return cards.length ? <><ul className="plain">{cards.slice(0, FIRST).map(l => { const sign = SIGN[signOf(l.map(f => f.known))]; return <li className="block" key={l[0]!.id}><strong>{l[0]!.title}</strong> <Status kind={sign[0]}>{sign[1]}</Status><br />{l[0]!.says}</li>; })}</ul>{cards.length > FIRST ? <p className="quiet">{F.more(cards.length - FIRST)}</p> : null}<Moves><Go to={link("discover/findings", round.id)}>{pages["discover/findings"]!.next![0]}</Go></Moves></> : <p>{F.none}</p>; }}</Shown> : <p className="quiet">{W.part.emptyCard}</p>;
}
const sees = (may: string[]) => may.some(x => ["comparisons", "coaching", "own-comparison", "own-coaching", "team-reports"].includes(x));
export default {
  pages: [{ id: "discover/findings", order: 15, path: true, next: () => "act/plan", open: p => sees(p.may), show: x => <Findings {...x} /> }],
  cards: [{ type: "findings", order: 15, size: "full", open: () => true, show: x => <FindingsCard {...x} /> }],
  words: { pages, cards: { findings: "What stands out" } },
} satisfies PartApp;

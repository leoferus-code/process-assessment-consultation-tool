// Scores: every round, one round, and groups next to each other. Every number was already cut down by the server to what this person may see.
import { useState } from "react";
import type { ReactNode } from "react";
import { canScore, levelRule, officialOf, scoreOne, teamFacts } from "../../engine/src/index.ts";
import type { Sample, Score, Template } from "../../engine/src/index.ts";
import { Bar, Card, dayOf, Empty, Export, Go, List, Moves, nameOf, niceDate, NotYet, Pick, PickRound, Print, round, Say, Shown, Slot, Status, title, upper, useAsk, useKit, useRound, W, Waiting } from "../../app/src/part.tsx";
import type { CardProps, Kind, PageProps, PartApp } from "../../app/src/part.tsx";
import { cards, D, pages } from "./words.ts";

const pct = (n: number) => `${round(n)}%`;
type Facts = ReturnType<typeof teamFacts>;
const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const levelKind = (t: Template, level: string | null): Kind => { const rule = levelRule(t), i = rule?.bands.findIndex(b => b.band === level) ?? -1; return !rule || i < 0 ? "none" : i === 0 ? "good" : i === rule.bands.length - 1 ? "bad" : "watch"; };
const Level = ({ t, level }: { t: Template; level: string | null }) => (level ? <Status kind={levelKind(t, level)}>{upper(level)}</Status> : null);
interface Place { id: string; label: string; subject: string | null; round: number | null; groups: { by: string; name: string }[]; released: string | null; version: string; sent: number; official: null | { date: string; overall: number; level: string | null; stage: string | null; weakest: string[]; open: number }; change: null | { from: string; points: number; same: boolean } }
type Official = Score & { role: string; date: string; stage: string | null; version: string };
// Whose form counts for the whole place, if the project says so.
const officialRole = (t: Template): string | null => { const r = (t.rules ?? []).find(x => x.kind === "select" && x.enabled !== false); return r?.kind === "select" ? t.organization?.roles?.find(x => x.id === r.from.role)?.label ?? r.from.role : null; };
const OfficialCard = ({ t, o }: { t: Template; o: Official | null }) => { const R = D.results, head = o && (t.content ?? []).find(c => c.type === "headline" && c.forLevel === o.level); const role = officialRole(t); return !o || o.overall === null ? (role ? <Card title={R.none(role)}><p>{R.noneMore(role)}</p></Card> : null) : <Card cls="chosen" title={R.official}><p className="number">{pct(o.overall)} <Level t={t} level={o.level} /></p>{head ? <p><strong>{String(head.label ?? "")}.</strong> {String(head.text ?? "")}</p> : null}<p>{R.by(t.organization?.roles?.find(r => r.id === o.role)?.label ?? o.role, niceDate(o.date))}</p>{o.reasons.some(r => r.changed) ? o.reasons.map(r => <p key={r.rule}><strong>{r.changed ? R.held : R.noted}</strong> {r.explain} ({r.because.join(", ")})</p>) : null}</Card>; };
const Fixes = ({ t, o }: { t: Template; o: Official }) => { const sort = (t.rules ?? []).find(r => r.kind === "sort"), top = sort?.kind === "sort" ? sort.keepTop ?? 5 : 5; return o.fixes.length ? <ol>{o.fixes.slice(0, top).map(f => <li key={f.id}>{f.text && !/undefined$/.test(f.text) ? f.text : title(t.items?.find(i => i.id === f.id))} <span className="quiet">{D.results.source(f.id)}{f.mustHave ? `, ${D.results.mustHave}` : ""}</span></li>)}</ol> : <p>{D.results.nothingToFix}</p>; };
const Sections = ({ list }: { list: { id: string; name: string; score: number | null }[] }) => <>{list.map(s => (s.score === null ? <p key={s.id}>{s.name}: <Status kind="none">{W.discover.hidden}</Status></p> : <Bar key={s.id} label={s.name} value={s.score} />))}</>;
function ResultsView({ t, o, facts, closed, early }: { t: Template; o: Official | null; facts: Facts | null; closed: boolean; early?: ReactNode }) {
  const R = D.results, ready = o !== null && o.overall !== null;
  return <><OfficialCard t={t} o={o} />{ready ? <div className="grid wide"><Card title={R.fixes}><Fixes t={t} o={o} /></Card><Card title={R.sections}><Sections list={o.sections} /></Card>{o.teams.length ? <Card title={R.teams}><Sections list={o.teams} /></Card> : null}{o.meters.map(m => <Card key={m.id} title={m.name}>{m.score !== null ? <><Bar label={m.name} value={m.score} /><p><Level t={t} level={m.level} /></p></> : null}</Card>)}</div> : null}
    {!closed ? early : facts ? facts.count ? <Card title={R.groupTitle}><p>{W.discover.people(facts.count)}.{facts.hidden ? ` ${W.discover.hiddenPeople(facts.hidden)}` : ""}</p><h3>{R.bySection}</h3><Sections list={facts.everyone.sections} /></Card> : early ?? <Card title={W.discover.hidden}><p>{W.discover.hiddenPeople(facts.hidden)}</p></Card> : null}</>;
}
function ResultsPage({ p, arg, link }: PageProps) {
  const R = D.results, places = useAsk<Place[]>("scores.list", { project: p.id }, 30), id = arg[0], [sort, setSort] = useState("newest"), at = places.data?.find(x => x.id === id), official = useAsk<Official | null>("official.read", at ? { collection: at.id } : null), teams = useAsk<{ closed: boolean; facts?: Facts; version: string }>("teams.read", at ? { collection: at.id } : null), kit = useKit(p, at);
  return <Shown from={places}>{list => { if (!list.length) return <Empty><Go to={link("collect")}>{W.discover.ask}</Go></Empty>;
    if (at) return <><p><a href={link("discover/results")}>← {R.all}</a></p><h2 className="big">{at.subject ?? at.label}</h2>{at.change ? <p>{R.change(round(at.change.points), at.change.from)}.{at.change.same ? "" : ` ${R.changeOther}`}</p> : null}{official.trouble ? <Shown from={official}>{() => null}</Shown> : official.loading || !kit ? null : <Shown from={teams}>{f => <><ResultsView t={kit} o={official.data} facts={f.facts ?? null} closed={f.closed} early={<NotYet p={p} round={at} link={link} />} /><p className="quiet">{W.discover.version(f.version)}</p><Moves><Print />{f.facts ? <Export name={at.label} rows={() => factRows(kit, f.facts!)} /> : null}</Moves>{f.closed ? <Slot name="result.keep" about={{ collection: at.id, kind: "team", name: at.label }} /> : null}</>}</Shown>}</>;
    const sorted = [...list].sort((a, b) => (sort === "lowest" ? (a.official?.overall ?? 101) - (b.official?.overall ?? 101) : sort === "highest" ? (b.official?.overall ?? -1) - (a.official?.overall ?? -1) : sort === "name" ? (a.subject ?? a.label).localeCompare(b.subject ?? b.label) : 0));
    const early = list.some(x => x.released || x.official) ? undefined : list.find(x => x.sent > 0) ?? list[0];
    return <>{early ? <NotYet p={p} round={early} link={link} /> : null}{list.length > 2 ? <Pick label={R.sort} value={sort} set={setSort} options={Object.entries(R.sorts)} /> : null}<Card title={R.all}><ul className="queue">{sorted.map(x => <li key={x.id}><a className="line" style={{ textDecoration: "none" }} href={link("discover/results", x.id)}><strong>{x.subject ?? x.label}<em className="quiet">{x.subject && x.subject !== x.label ? `${x.label}. ` : ""}{D.forms(x.sent)}</em></strong><span>{x.official ? <>{pct(x.official.overall)} <Level t={p.kit} level={x.official.level} /></> : <Status kind="none">{x.released ? R.group : R.open}</Status>}{x.change ? <em>{R.change(round(x.change.points), x.change.from)}</em> : null}</span><span>{x.official?.weakest.length ? `${R.weakest}: ${x.official.weakest.slice(0, 2).join(", ")}` : ""}{x.official?.open ? <em>{R.openMust(x.official.open)}</em> : null}</span></a></li>)}</ul></Card><Moves><Print /><Export name={p.name} rows={() => [[W.rounds.title, W.rounds.subject, R.official, W.build.score.level, R.weakest, W.common.date], ...sorted.map(x => [x.label, x.subject, x.official ? round(x.official.overall, 1) : "", x.official?.level, x.official?.weakest.join("; "), dayOf(x.official?.date)])]} /></Moves></>; }}</Shown>;
}
const factRows = (t: Template, f: Facts): unknown[][] => [[W.build.ask.text, ...f.columns.map(c => c.names.join(" + ")), D.teams.everyone], ...f.items.map(i => [t.items?.find(q => q.id === i.id)?.text ?? i.id, ...i.columns.map(c => (c?.percent === null || c?.percent === undefined ? "" : round(c.percent, 1))), i.everyone?.percent === null || !i.everyone ? "" : round(i.everyone.percent, 1)])];

// ---------- By group ----------
function Differences({ t, facts, most = 8 }: { t: Template; facts: Facts; most?: number }) {
  const T = D.teams, list = facts.items.flatMap(i => { const all = i.columns.flatMap((c, n) => (c?.firm === null || c?.firm === undefined ? [] : [{ n, firm: c.firm }])); if (all.length < 2) return []; const high = all.reduce((a, b) => (b.firm > a.firm ? b : a)), low = all.reduce((a, b) => (b.firm < a.firm ? b : a)); return [{ id: i.id, high, low, gap: high.firm - low.firm }]; }).filter(x => x.gap >= 10).sort((a, b) => b.gap - a.gap), name = (n: number) => facts.columns[n]!.names.join(" + ");
  return list.length ? <ul className="results">{list.slice(0, most).map(x => <li key={x.id}><strong>{title(t.items?.find(q => q.id === x.id), x.id)}</strong><Bar label={name(x.high.n)} value={x.high.firm} /><Bar label={name(x.low.n)} value={x.low.firm} /></li>)}</ul> : <p>{T.none}</p>;
}
function TeamReport({ t, facts, at }: { t: Template; facts: Facts; at: number }) {
  const T = D.teams, report = (t.reports ?? []).filter(r => r.type === "team-report").find(r => facts.columns[at]!.names.includes(r.column)), team = report?.team ?? (t.organization?.roles ?? []).find(r => facts.columns[at]!.names.includes(r.label))?.team, col = facts.columns[at]!, rows = facts.items.map(i => ({ q: t.items?.find(x => x.id === i.id), mine: i.columns[at]?.firm ?? null, all: i.columns.flatMap((c, n) => (n === at || c?.firm === null || c?.firm === undefined ? [] : [c.firm])) })), work = rows.filter(r => r.mine !== null && (!r.q?.team || !team || r.q.team === team)).sort((a, b) => b.mine! - a.mine!), others = rows.filter(r => r.mine !== null && r.all.length).map(r => ({ ...r, gap: mean(r.all)! - r.mine! })).filter(r => Math.abs(r.gap) >= 20).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  const Line = ({ list }: { list: typeof work }) => (list.length ? <>{list.map(r => <Bar key={r.q?.id} label={title(r.q)} value={r.mine!} />)}</> : <p className="quiet">{W.discover.hidden}</p>);
  return <div className="report"><Card title={col.names.join(" + ")}>{col.official ? <p className="note">{T.official(col.names.join())}</p> : null}<p>{W.discover.people(col.count)}{col.names.length > 1 ? `. ${T.joined}` : ""}</p><Sections list={col.scores.sections} /></Card><div className="grid wide"><Card title={T.strengths}><Line list={work.slice(0, 3)} /></Card><Card title={T.weak}><Line list={work.slice(-3).reverse()} /></Card></div>{others.length ? <Card title={T.seen}><ul className="results">{others.slice(0, 5).map(r => <li key={r.q?.id}><strong>{title(r.q)}</strong><Bar label={col.names.join(" + ")} value={r.mine!} /><Bar label={T.everyone} value={mean(r.all)!} /></li>)}</ul></Card> : null}</div>;
}
const FullFacts = ({ t, facts }: { t: Template; facts: Facts }) => <details className="card"><summary><span className="title">{D.teams.full}</span></summary><p className="quiet">{D.teams.same}</p><div className="scroll" tabIndex={0} role="region" aria-label={D.teams.full}><table><thead><tr><th>{W.build.ask.text}</th>{facts.columns.map((c, n) => <th key={n}>{c.names.join(" + ")} ({c.count})</th>)}<th>{D.teams.everyone}</th></tr></thead><tbody>{facts.items.map(i => <tr key={i.id}><td>{t.items?.find(q => q.id === i.id)?.text}</td>{i.columns.map((c, n) => <td key={n}>{c?.percent === null || !c ? W.discover.hidden : `${pct(c.percent)}${c.unsure ? `. ${D.teams.sure}: ${c.unsure}` : ""}`}</td>)}<td>{i.everyone?.percent === null || !i.everyone ? W.discover.hidden : pct(i.everyone.percent)}</td></tr>)}</tbody></table></div></details>;
function TeamsView({ t, facts }: { t: Template; facts: Facts }) {
  const T = D.teams, [at, setAt] = useState(0);
  if (!facts.columns.length) return <Card title={W.discover.hidden}><p>{W.discover.hiddenPeople(facts.hidden)}</p></Card>;
  return <>{facts.mixedStages ? <Say kind="watch">{T.mixed}</Say> : null}<Card title={T.differ}><p className="quiet">{T.big}</p><Differences t={t} facts={facts} /></Card><Pick label={T.pick} value={String(at)} set={v => setAt(Number(v))} options={facts.columns.map((c, n) => [String(n), c.names.join(" + ")] as const)} /><TeamReport t={t} facts={facts} at={Math.min(at, facts.columns.length - 1)} /><FullFacts t={t} facts={facts} /></>;
}
function TeamsPage({ p, arg, link }: PageProps) {
  const { rounds, list, at } = useRound(p, arg, r => r.released !== null && !r.stopped), data = useAsk<{ facts?: Facts; version: string }>("teams.read", at ? { collection: at.id } : null), kit = useKit(p, at);
  return <Shown from={rounds}>{() => at ? <><PickRound list={list} at={at} to={v => link("discover/teams", v)} /><Shown from={data}>{d => d.facts ? !kit ? <Waiting /> : <><TeamsView t={kit} facts={d.facts} /><Moves><Print /><Export name={nameOf(at)} rows={() => factRows(kit, d.facts!)} /></Moves></> : <Empty />}</Shown></> : <Empty><Go to={link("collect")}>{W.discover.ask}</Go></Empty>}</Shown>;
}

const officialFrom = (t: Template, sample: Sample): Official | null => { const o = officialOf(t, sample.responses ?? []); return o ? { role: o.role, date: o.date, stage: o.stage ?? null, version: t.version, ...scoreOne(t, o.answers, o.stage) } : null; };
function Preview({ t, sample }: { t: Template; sample: Sample }) { return <div className="framed stacked"><ResultsView t={t} o={officialFrom(t, sample)} facts={teamFacts(t, sample.responses ?? [])} closed /></div>; }

// ---------- After sending a form: the person's own result ----------
function OwnResult({ access }: { access: object }) {
  const F = D.own, result = useAsk<{ overall: number | null; level: string | null; sections: { id: string; name: string; score: number | null }[] }>("result.own", access), r = result.data;
  return r && r.overall !== null ? <Card title={F.result}><p className="number">{round(r.overall)}%{r.level ? `, ${r.level}` : ""}</p><List items={r.sections.filter(s => s.score !== null).map(s => `${s.name}: ${round(s.score!)}%`)} /><p className="quiet">{F.resultMore}</p></Card> : null;
}

// ---------- On the dashboard ----------
const Nothing = () => <p className="quiet">{W.part.emptyCard}</p>;
function OfficialPart({ p, t, round: at, show }: CardProps & { show(o: Official, t: Template): ReactNode }) { const o = useAsk<Official | null>("official.read", at ? { collection: at.id } : null), kit = useKit(p, at) ?? t; return !at ? <Nothing /> : o.loading ? <Waiting /> : o.trouble ? <Shown from={o}>{() => null}</Shown> : o.data ? show(o.data, kit) : <Nothing />; }
function FactsPart({ p, t, round: at, show }: CardProps & { show(f: Facts, t: Template): ReactNode }) { const f = useAsk<{ facts?: Facts }>("teams.read", at ? { collection: at.id } : null), kit = useKit(p, at) ?? t; return at ? <Shown from={f}>{x => (x.facts ? show(x.facts, kit) : <Nothing />)}</Shown> : <Nothing />; }
function ChangeCard({ p, round: at }: CardProps) { const places = useAsk<Place[]>("scores.list", { project: p.id }); return <Shown from={places}>{list => { const x = list.find(q => q.id === at?.id); return x?.change ? <p><strong>{D.results.change(round(x.change.points), x.change.from)}</strong>{x.change.same ? "" : `. ${D.results.changeOther}`}</p> : <><p><Status kind="none">{D.changeNone}</Status></p><p className="quiet">{D.changeNoneMore}</p></>; }}</Shown>; }

const scored = (t: Template) => Boolean(levelRule(t)) && (t.items ?? []).some(i => canScore(t, i)), may = (p: PageProps["p"]) => p.may.includes("team-reports");
export default {
  pages: [
    { id: "discover/results", order: 30, path: true, open: may, show: x => <ResultsPage {...x} /> },
    { id: "discover/teams", order: 40, path: true, open: p => may(p) && (p.kit.reports ?? []).some(r => r.type === "team-report"), show: x => <TeamsPage {...x} /> }],
  cards: [
    { type: "official", order: 10, open: () => true, show: x => <OfficialPart {...x} show={(o, t) => <OfficialCard t={t} o={o} />} /> },
    { type: "sections", order: 20, size: "full", open: () => true, show: x => <OfficialPart {...x} show={o => (o.sections.length ? <Sections list={o.sections} /> : <Nothing />)} /> },
    { type: "teams", order: 30, use: "groups", open: () => true, show: x => <FactsPart {...x} show={(f, t) => (f.columns.length ? <Differences t={t} facts={f} most={3} /> : <Nothing />)} /> },
    { type: "fixes", order: 40, size: "full", open: () => true, show: x => <OfficialPart {...x} show={(o, t) => (o.fixes ? <Fixes t={t} o={o} /> : <Nothing />)} /> },
    { type: "rounds", order: 110, use: "earlier", onlyAsked: true, open: () => true, show: x => <ChangeCard {...x} /> }],
  slots: {
    "report.team": ({ t, result }: { t: Template; result: { facts?: Facts } }) => (result.facts ? <TeamsView t={t} facts={result.facts} /> : <Empty />),
    "preview.results": { open: ({ t }: { t: Template }) => !t.comparison && scored(t), show: Preview },
    // The plain page with answers isn't needed when every question has a score.
    "answers.instead": { open: ({ t }: { t: Template }) => Boolean(levelRule(t)) && !(t.items ?? []).some(i => i.type !== "text" && !canScore(t, i)), show: () => null },
    "form.sent": { open: ({ form }: { form: { may: { result: boolean } } }) => form.may.result, show: OwnResult },
  },
  words: { pages, cards },
} satisfies PartApp;

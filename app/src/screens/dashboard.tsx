// The dashboard: which cards a project gets, and how they are arranged.
import { useState } from "react";
import type { ReactNode } from "react";
import { runBrief } from "../../../engine/src/index.ts";
import type { AnswerFacts, Between, Breakdown, Layout, LayoutCard, Template } from "../../../engine/src/index.ts";
import { ask, useAsk, useDo } from "../api.ts";
import { After, Bar, Button, Card, Field, Moves, Pick, round, Shown, Status, Waiting } from "../pieces.tsx";
import { cardTitle, ShowCard } from "../part.tsx";
import { PAGES } from "../pages.tsx";
import type { PageProps } from "../pages.tsx";
import { W } from "../words.ts";
import { cardsFor, suggested } from "../layouts.ts";
import { nameOf, Print, useKit } from "../results.tsx";
import type { Round } from "../results.tsx";
import { BetweenView, Coverage, Differences, First, Fixes, OfficialCard, Sections, SectionPairs, TotalsView, totalsMax } from "./discover.tsx";
import type { Facts, Official, Place, Row } from "./discover.tsx";

const D = W.discover.dash, C = W.build.dash;
// One set of numbers, and the answer to one question. It always says what the rule needs, and what it can't tell.
export function BriefCard({ t, id, facts }: { t: Template; id: string; facts: Facts | null }) {
  const b = t.briefs?.find(x => x.id === id);
  if (!b?.rules?.length || !facts?.columns.length) return <p className="quiet">{D.empty}</p>;
  const areas = facts.everyone.sections.filter(s => s.score !== null).map(s => ({ id: s.id, label: s.name, score: s.score!, validResponses: Math.max(0, ...facts.items.filter(i => t.items?.find(q => q.id === i.id)?.section === s.id).map(i => i.everyone!.total)) })), groups = facts.columns.filter(c => c.scores.overall !== null).map(c => ({ id: c.names.join(), label: c.names.join(" + "), score: c.scores.overall!, count: c.count }));
  const next = b.nextStep ? <p><strong>{D.next}.</strong> {String(b.nextStep)}</p> : null;
  return <>{runBrief({ rules: b.rules }, { areas, groups: groups.length ? groups : [{ id: "-", label: "-", score: 0 }], checks: Object.fromEntries((b.rules.flatMap(r => (r.kind === "gap" ? r.checkFirst ?? [] : []))).map(c => [c, false])) }).map((r, n) => {
    if (r.kind === "areas") { const low = r.areas.filter(a => a.status !== "clear").sort((a, c) => a.score - c.score), a = low.find(x => x.status === "flagged") ?? low[0]; return <div key={n}>{!a ? <p><Status kind="good">{D.clear}</Status></p> : <><p><Status kind={a.status === "flagged" ? "bad" : "watch"}>{a.status === "flagged" ? D.flagged(a.label) : D.few}</Status></p><Bar label={a.label} value={a.score} /><p className="quiet">{r.rule.explain} {W.discover.people(a.validResponses ?? 0)}.</p></>}{a?.status === "flagged" ? next : null}</div>; }
    if (groups.length < 2) return <p key={n} className="quiet">{D.empty}</p>;
    return <div key={n}><p><Status kind={r.level ? "watch" : "good"}>{r.level ? D.apart(r.high.label, r.low.label, round(r.gap)) : D.agree}</Status></p>{[r.high, r.low].map(g => <Bar key={g.id} label={g.label} value={g.score} />)}<p className="quiet">{r.rule.explain} {r.level ? D.notCause : ""}</p>{r.level ? next : null}</div>;
  })}</>;
}
interface Data { rounds: Round[] | null; at: Round | null; facts: Facts | null; official: Official | null; places: Place[] | null; rows: Row[] | null; totals: Breakdown | null; answers: AnswerFacts | null; between: (Between & { names: Record<string, string> }) | null; requests: { history: { status: string }[] }[] | null }
function Inside({ t, c, d, p, link, picked }: { t: Template; c: LayoutCard; d: Data; p: PageProps["p"]; link: PageProps["link"]; picked: boolean }): ReactNode {
  const none = <p className="quiet">{D.empty}</p>, rows = d.rows ?? [];
  switch (c.type) {
    case "summary": return d.at?.sent !== null && d.at ? <div className="figures"><div><strong className="number">{d.at.sent}</strong><span>{W.rounds.sent}</span></div><div><strong className="number">{d.at.started}</strong><span>{W.rounds.started}</span></div></div> : rows.length ? <Coverage t={t} rows={rows} /> : none;
    case "official": return d.official ? <OfficialCard t={t} o={d.official} /> : none;
    case "sections": return d.official?.sections.length ? <Sections list={d.official.sections} /> : d.facts?.count ? <Sections list={d.facts.everyone.sections} /> : none;
    case "teams": return d.facts?.columns.length ? <Differences t={t} facts={d.facts} most={3} /> : none;
    case "fixes": return d.official?.fixes ? <Fixes t={t} o={d.official} /> : none;
    case "first": return rows.length ? <First t={t} rows={rows} /> : none;
    case "gaps": return rows.some(r => r.points && Object.keys(r.points).length) ? <SectionPairs t={t} rows={rows} /> : none;
    case "coverage": return rows.length ? <Coverage t={t} rows={rows} /> : none;
    case "totals": return d.totals ? <TotalsView totals={d.totals} max={totalsMax(t)} shown={t.comparison ? n => String(round(n, 1)) : n => `${round(n)}%`} /> : none;
    case "brief": return <BriefCard t={t} id={c.brief ?? ""} facts={d.facts} />;
    case "rounds": { const x = d.places?.find(p => p.id === d.at?.id); return x?.change ? <p><strong>{W.discover.results.change(round(x.change.points), x.change.from)}</strong>{x.change.same ? "" : `. ${W.discover.results.changeOther}`}</p> : <><p><Status kind="none">{D.changeNone}</Status></p><p className="quiet">{D.changeNoneMore}</p></>; }
    case "observers": return d.between ? <BetweenView t={t} b={d.between} names={d.between.names} /> : none;
    case "requests": return d.requests ? <><p className="number">{d.requests.filter(r => !["completed", "declined", "done"].includes(r.history.at(-1)?.status ?? "")).length}</p><p>{W.pages["act/requests"]!.tab}</p></> : none;
    case "note": return <p>{c.text ?? ""}</p>;
    default: return <ShowCard p={p} t={t} card={c} round={d.at} picked={picked} link={link} />;
  }
}
function DashboardPage({ p, link, again }: PageProps) {
  const t = p.kit, may = (x: string) => p.may.includes(x), q = { project: p.id }, two = Boolean(t.comparison), rounds = useAsk<Round[]>("collection.list", q), done = (rounds.data ?? []).filter(r => r.released && !r.stopped), [pick, setPick] = useState(""), at = done.find(r => r.id === pick) ?? done[0] ?? null, scores = p.parts.scores && may("team-reports"), here = at ? { collection: at.id } : null;
  const places = useAsk<Place[]>("scores.list", scores ? q : null), official = useAsk<Official | null>("official.read", scores ? here : null), teams = useAsk<{ facts?: Facts }>("teams.read", scores ? here : null), rows = useAsk<Row[]>("overview.read", two && may("comparisons") ? q : null), totals = useAsk<Breakdown>("totals.read", p.parts.totals && may("totals") ? q : null), between = useAsk<Between & { names: Record<string, string> }>("between.read", two && may("comparisons") ? q : null), requests = useAsk<{ history: { status: string }[] }[]>("request.list", p.parts.requests && may("coaching") ? q : null), old = useKit(p, at);
  const saved = (t.layouts ?? []).filter(l => p.owner || !l.for?.length || (p.role && l.for.includes(p.role))), [which, setWhich] = useState(""), base = saved.find(l => l.id === which) ?? saved[0] ?? suggested(p, t), [edit, setEdit] = useState<Layout | null>(null), layout = edit ?? base, briefs = (t.briefs ?? []).filter(b => b.rules?.length && scores), [decide, setDecide] = useState(""), [compare, setCompare] = useState(""), work = useDo(), [next, setNext] = useState("summary");
  const d: Data = { rounds: rounds.data, at, facts: teams.data?.facts ?? null, official: official.data, places: places.data, rows: rows.data?.filter(r => !pick || r.id === pick) ?? null, totals: totals.data, answers: null, between: between.data, requests: requests.data };
  const change = (cards: LayoutCard[]) => setEdit({ ...layout, cards }), cards = layout.cards, wanted = decide ? [{ id: `decide-${decide}`, type: "brief", brief: decide, size: "full" } as LayoutCard, ...cards.filter(c => c.type !== "brief")] : cards, extra: LayoutCard[] = compare === "earlier" && !cards.some(c => c.type === "rounds") ? [{ id: "compare", type: "rounds", size: "full" }] : compare === "groups" ? [{ id: "compare", type: two ? "totals" : "teams", size: "full" }] : [];
  if (rounds.loading) return <Waiting />;
  if (rounds.trouble) return <Shown from={rounds}>{() => null}</Shown>;
  return <>{!edit ? <Card><div className="three">{briefs.length ? <Pick label={D.decide} value={decide} set={setDecide} options={[["", D.everything], ...briefs.map(b => [b.id, String(b.label ?? b.id)] as const)]} /> : null}{done.length ? <Pick label={D.data} value={pick} set={setPick} options={[["", D.newest], ...done.map(r => [r.id, nameOf(r)] as const)]} /> : null}{scores || two ? <Pick label={D.compare} value={compare} set={setCompare} options={[["", D.nothing], ...(scores ? [["earlier", D.earlier] as const] : []), ["groups", D.groups]]} /> : null}{saved.length > 1 ? <Pick label={D.which} value={base.id} set={setWhich} options={saved.map(l => [l.id, l.label] as const)} /> : null}</div>{saved.length ? null : <p className="quiet">{D.none}</p>}</Card> : null}<After work={work} />
    <div className="dash">{[...extra, ...(edit ? cards : wanted)].map((c, n) => <section key={c.id} className={`card${c.size === "full" ? " whole" : ""}`}><h2>{c.type === "brief" ? String(t.briefs?.find(b => b.id === c.brief)?.label ?? W.cards.brief) : cardTitle(t, c)}</h2>
      {edit ? <>{c.type === "note" ? <Field label={C.text} long value={c.text ?? ""} set={v => change(cards.map(x => (x === c ? { ...x, text: v } : x)))} /> : null}<Pick label={C.size} value={c.size ?? "half"} set={v => change(cards.map(x => (x === c ? { ...x, size: v } : x)))} options={[["half", C.half], ["full", C.full]]} /><Moves><Button disabled={!n} label={`${D.up}: ${cardTitle(t, c)}`} onClick={() => change(cards.map((x, i) => (i === n - 1 ? c : i === n ? cards[n - 1]! : x)))}>{D.up}</Button><Button disabled={n === cards.length - 1} label={`${D.down}: ${cardTitle(t, c)}`} onClick={() => change(cards.map((x, i) => (i === n + 1 ? c : i === n ? cards[n + 1]! : x)))}>{D.down}</Button><Button label={`${W.common.remove}: ${cardTitle(t, c)}`} onClick={() => change(cards.filter(x => x !== c))}>{W.common.remove}</Button></Moves></>
        : c.type === "first" && d.rows?.length ? <First t={t} rows={d.rows} open={r => link("discover/compare", r.id)} /> : <Inside t={["official", "sections", "teams", "fixes", "brief"].includes(c.type) && old ? { ...old, briefs: t.briefs ?? [] } : t} c={c} d={d} p={p} link={link} picked={Boolean(pick)} />}</section>)}</div>
    {edit ? <Card><Field label={C.label} value={edit.label} set={v => setEdit({ ...edit, label: v })} /><div className="split"><Pick label={C.add} value={next} set={setNext} options={cardsFor(p, t).filter(c => c !== "brief").map(c => [c, W.cards[c]!] as const).concat(briefs.map(b => [`brief:${b.id}`, String(b.label ?? b.id)] as const))} /><Button onClick={() => { const [type, brief] = next.split(":") as [string, string?]; change([...cards, { id: `${type}-${Date.now().toString(36)}`, type, size: "half", ...(brief ? { brief } : {}) }]); }}>{C.add}</Button></div><Moves><Button main busy={work.busy} disabled={!edit.label.trim()} onClick={() => void work.run(async () => { const all = t.layouts ?? [], layouts = all.some(l => l.id === edit.id) ? all.map(l => (l.id === edit.id ? edit : l)) : [...all, edit]; await ask("layout.save", { project: p.id, version: t.version, layouts }); setEdit(null); await again(); return D.saved; })}>{W.common.save}</Button><Button onClick={() => setEdit(null)}>{W.common.cancel}</Button></Moves></Card>
      : <Moves><Print />{p.may.includes("setup") ? <Button onClick={() => setEdit(structuredClone(base))}>{D.arrange}</Button> : null}{p.may.includes("setup") && saved.length ? <Button onClick={() => setEdit({ ...suggested(p, t), id: `d-${Date.now().toString(36)}`, label: "" })}>{C.make}</Button> : null}</Moves>}</>;
}
PAGES.push({ id: "discover/dashboard", order: 100, path: true, open: p => ["comparisons", "team-reports", "totals"].some(x => p.may.includes(x)), show: x => <DashboardPage {...x} /> });

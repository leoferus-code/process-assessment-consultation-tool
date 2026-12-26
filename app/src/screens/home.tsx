// Home: every project of this person, and new ones. And the first page of one project.
import { useState } from "react";
import { ask, useAsk, useDo } from "../api.ts";
import { After, Button, Card, Field, go, Go, Head, List, Moves, Shown, useMe } from "../pieces.tsx";
import { nextPage, openPages, STEPS } from "../pages.tsx";
import type { Project } from "../pages.tsx";
import { Slot } from "../part.tsx";
import { W } from "../words.ts";
import { Restore } from "./safe.tsx";

const H = W.home;
// The project first, then each step one stair lower. A step this person can't open is drawn, but isn't a link.
export function Cascade({ to }: { to: (step: string) => string | null }) {
  const stairs = [["build", 104, 146], ["collect", 160, 222], ["discover", 216, 298], ["act", 272, 374]] as const, from = [[52, 90], ...stairs.map(([, x, y]) => [x, y + 24])] as [number, number][];
  return <figure className="cascade"><svg viewBox="0 0 440 410" role="group" aria-label={H.cascade}>
    <defs><radialGradient id="glow"><stop offset="0" stopColor="#1B62B8" stopOpacity=".6" /><stop offset="1" stopColor="#020814" stopOpacity="0" /></radialGradient><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="#3E9BE6" /></marker></defs>
    <ellipse cx="200" cy="205" rx="215" ry="200" fill="url(#glow)" />
    {stairs.map(([id, x, y], i) => { const [fx, fy] = from[i]!; return <path key={id} d={`M${fx} ${fy} V${y - 16} Q${fx} ${y} ${fx + 16} ${y} H${x - 30}`} fill="none" stroke="#3E9BE6" strokeWidth="3" markerEnd="url(#tip)" />; })}
    <circle cx="52" cy="50" r="38" fill="#081A3C" stroke="#D6EEFF" strokeWidth="4" /><circle cx="52" cy="50" r="13" fill="#42AEFF" /><text className="first-stair" x="106" y="60">{H.project}</text>
    {stairs.map(([id, x, y], i) => { const at = to(id), name = W.steps[id]!.title, inside = <><rect className="hit" x={x - 26} y={y - 28} width={436 - x + 26} height="56" rx="28" /><circle cx={x} cy={y} r="22" fill="#081A3C" stroke="#9AD7FF" strokeWidth="4" /><text aria-hidden="true" className="stair" x={x} y={y + 8} textAnchor="middle">{i + 1}</text><text x={x + 36} y={y + 9}>{name}</text></>; return at ? <a key={id} href={at}>{inside}</a> : <g key={id}>{inside}</g>; })}
  </svg><figcaption><strong>{H.inWords}</strong> {H.cascadeWords}</figcaption></figure>;
}

export function Home() {
  const { me, reload } = useMe();
  if (!me) return null;
  const last = me.projects.at(-1);
  return <><div className="hero"><Head title={H.title} lead={me.projects.length ? H.lead : H.none}>{!me.projects.length && !me.keeper ? <p>{H.noneMore}</p> : null}{me.keeper ? <p className="moves"><Go main to="#/new">{H.scratch}</Go></p> : null}</Head><Cascade to={s => (last ? `#/p/${last.id}/${s}` : null)} /></div>
    {me.projects.length ? <><h2 className="big">{H.yours}</h2><div className="grid">{me.projects.map(p => <a className="card pick" key={p.id} href={`#/p/${p.id}`}><strong className="title">{p.name}</strong><span className="quiet">{p.example ? H.example : p.owner ? H.owner : H.member}</span><span className="status">{H.open}</span></a>)}</div></> : null}
    {me.keeper ? <Templates done={reload} /> : null}{me.keeper ? <details className="card"><summary><span className="title">{W.setup.restore}</span></summary><Restore /></details> : null}
    <div className="grid wide"><Card title={H.always}><List items={H.alwaysList} /><Slot name="home.always" about={{}} /></Card></div></>;
}
interface FromLibrary { name: string; id: string; version: string; questions: number }
function Templates({ done }: { done(): Promise<void> }) {
  const about = useAsk<{ templates: FromLibrary[] }>("copy.about", {}), work = useDo(), [naming, setNaming] = useState<string | null>(null), [name, setName] = useState("");
  return <Shown from={about}>{({ templates }) => !templates.length ? null : <><h2 className="big">{H.templates}</h2><p className="lead">{H.templatesMore}</p><After work={work} /><div className="grid wide">{templates.map(t => <Card key={t.id} title={t.name}><p className="quiet">{t.questions ? H.questions(t.questions) : H.noQuestions}</p>
    {naming === t.id ? <form onSubmit={e => { e.preventDefault(); void work.run(async () => { const template = await ask("copy.template", { name: t.name }), { project } = await ask("project.create", { name, template }); await done(); go(`#/p/${project}`); }); }}><Field label={H.naming} value={name} set={setName} required /><Moves><Button main submit busy={work.busy}>{H.create}</Button><Button onClick={() => setNaming(null)}>{W.common.cancel}</Button></Moves></form>
      : <Moves><Button onClick={() => { setNaming(t.id); setName(t.name); }}>{H.use}</Button>{t.questions ? <Button busy={work.busy} onClick={() => void work.run(async () => { const { project } = await ask("project.example", { name: t.name }); await done(); go(`#/p/${project}`); })}>{H.see}</Button> : null}</Moves>}</Card>)}</div></>}</Shown>;
}

export function ProjectHome({ p }: { p: Project }) {
  const open = openPages(p), steps = STEPS.filter(s => open.some(x => x.id.startsWith(`${s}/`))), to = (s: string) => (steps.includes(s) ? `#/p/${p.id}/${s}` : null), next = nextPage("", open);
  return <><div className="hero"><Head title={p.name} lead={p.kit.identity ? String((p.kit.identity as { purpose?: string }).purpose ?? "") : ""} over={p.owner ? H.owner : p.kit.organization?.roles?.find(r => r.id === p.role)?.label}>{next ? <p className="moves"><Go main to={`#/p/${p.id}/${next.id}`}>{W.pages[next.id]?.next?.[0] ?? W.pages[next.id]?.tab}</Go></p> : null}</Head><Cascade to={to} /></div>
    <Slot name="home.due" about={{ project: p.id }} />{steps.length ? <><h2 className="big">{H.four}</h2><div className="grid">{steps.map(s => <a className="card" key={s} href={to(s)!}><span className="title">{W.steps[s]!.title}</span><span className="quiet">{W.steps[s]!.line}</span></a>)}</div></> : <Card title={H.nothing}><p>{H.nothingMore}</p></Card>}
    {p.kit.identity && (p.kit.identity as { disclaimer?: string }).disclaimer ? <p className="note">{(p.kit.identity as { disclaimer?: string }).disclaimer}</p> : null}</>;
}


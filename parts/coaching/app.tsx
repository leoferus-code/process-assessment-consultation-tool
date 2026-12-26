// The talk: what to start with, both comments, what might explain it, one plan, and how it ended.
import { useState } from "react";
import { After, ask, Button, Card, Choices, Field, go, Go, List, Moves, niceDate, Pick, Shown, Status, Tick, TooSlow, useAsk, useDo, useProject } from "../../app/src/part.tsx";
import type { PageProps, PartApp } from "../../app/src/part.tsx";
import type { Ending, Standing } from "./talk.ts";
import { ENDING, K, pages, STANDING } from "./words.ts";

interface Talk { slow: string[]; round: string; ratings: boolean; first: { title: string; sides: { side: string; says: string }[] } | null; mine: boolean; people: { name: string; side: string; account: boolean; me: boolean; comment: { text: string; revision: number } | null; ending: Ending | null }[]; factors: { text: string; by: string; me: boolean }[]; pick: string[]; questions: string[]; endings: Ending[]; plan: { id: string | null; tasks: { text: string; who: string | null; day: string | null; status: string }[] } | null; mark: string; standing: Standing }

function Mine({ id, was, again }: { id: string; was: Talk["people"][number]; again(): Promise<void> }) {
  const [words, setWords] = useState(was.comment?.text ?? ""), work = useDo(), revision = was.comment?.revision ?? 0;
  return <Card title={K.yours} cls="chosen"><Field label={<span className="sr">{K.yours}</span>} hint={K.yoursHint} value={words} set={setWords} long rows={4} /><After work={work} /><Moves><Button main busy={work.busy} disabled={!words.trim() || words.trim() === was.comment?.text} onClick={() => void work.run(async () => { const r = await ask<{ changed: boolean }>("coaching.comment", { collection: id, text: words, revision }); await again(); return r.changed ? K.changed : K.saved; })}>{K.saveComment}</Button></Moves></Card>;
}
function Might({ id, d, again }: { id: string; d: Talk; again(): Promise<void> }) {
  const [other, setOther] = useState(""), work = useDo(), on = (t: string) => d.factors.find(f => f.text.toLowerCase() === t.toLowerCase()), set = (text: string, yes: boolean) => void work.run(async () => { await ask("coaching.factor", { collection: id, text, on: yes }); setOther(""); await again(); }), own = d.factors.filter(f => !d.pick.some(x => x.toLowerCase() === f.text.toLowerCase())).map(f => f.text);
  return <Card title={K.might}><p>{d.mine ? K.mightMore : K.mightTheirs}</p>{d.factors.length ? <List items={d.factors.map(f => (f.me ? f.text : `${f.text}, ${K.by(f.by)}`))} /> : d.mine ? null : <p>{K.nothing}</p>}{d.mine ? <details><summary>{K.pick}</summary><fieldset><legend className="sr">{K.might}</legend>{[...d.pick, ...own].map(x => { const f = on(x); return <Tick key={x} on={Boolean(f)} set={v => set(x, v)}>{x}{f && !f.me ? <small>{K.by(f.by)}</small> : null}</Tick>; })}</fieldset><Field label={K.other} value={other} set={setOther} /><Moves><Button busy={work.busy} disabled={!other.trim()} onClick={() => set(other, true)}>{K.addIt}</Button></Moves></details> : null}<After work={work} /></Card>;
}
function End({ id, d, again }: { id: string; d: Talk; again(): Promise<void> }) {
  const me = d.people.find(p => p.me), [pick, setPick] = useState<Ending | null>(me?.ending ?? null), work = useDo(), s = STANDING[d.standing], out = d.people.filter(p => !p.account).map(p => p.name), half = out.length > 0 && d.standing.startsWith("agreed");
  return <Card title={K.end}><p>{half ? <Status kind="watch">{K.half(out.join(", "))}</Status> : <Status kind={s[0]}>{s[1]}</Status>}</p>{d.people.filter(p => p.ending && !p.me).map(p => <p key={p.name}>{K.said(p.name, ENDING[p.ending!][0])}</p>)}{d.mine ? <><Choices name="end" legend={K.endMore} value={pick} set={setPick} options={d.endings.map(e => ({ value: e, label: ENDING[e][0], more: ENDING[e][1] }))} /><After work={work} /><Moves><Button busy={work.busy} disabled={!pick || (pick === me?.ending && d.standing !== "plan-changed")} onClick={() => void work.run(async () => { await ask("coaching.end", { collection: id, ending: pick, mark: d.mark }); await again(); })}>{K.saveEnd}</Button></Moves></> : null}</Card>;
}
function TalkView({ id, link }: { id: string; link: PageProps["link"] }) {
  const data = useAsk<Talk>("coaching.talk", { collection: id });
  return <Shown from={data}>{d => { const me = d.people.find(p => p.me && p.account); return <>
    <Card title={d.first ? `${K.start}: ${d.first.title}` : K.start}>{d.first ? <p className="seen">{d.first.sides.map(s => `${s.side}: ${s.says}`).join(". ")}.</p> : <p>{d.ratings ? K.same : K.noRatings}</p>}{d.mine && d.ratings ? <p className="quiet">{K.kept}</p> : null}{d.questions.length ? <details><summary>{K.ask}</summary><List items={d.questions} cls="spaced" /></details> : null}</Card>
    {d.mine ? null : <p className="quiet">{K.onlyRead(d.people.filter(p => p.account).map(p => p.name))}</p>}{me && d.mine ? <Mine key={me.comment?.revision ?? 0} id={id} was={me} again={data.again} /> : null}
    {d.people.filter(p => !p.me).map((p, n) => <Card key={n} title={K.theirs(p.name)}>{p.comment ? <blockquote>{p.comment.text}</blockquote> : <p className="quiet">{p.account ? K.nothing : d.mine ? K.noAccount(p.name) : K.noComment(p.name)}</p>}</Card>)}
    <Might id={id} d={d} again={data.again} />
    {d.slow.length ? <TooSlow parts={d.slow} again={data.again} /> : <><Card title={d.mine ? K.plan : K.planTheirs}>{!d.plan ? <p className="quiet">{K.planOff}</p> : <>{d.plan.tasks.length ? <ul className="plain">{d.plan.tasks.map((t, n) => <li className="block" key={n}><strong>{t.text}</strong>{t.who || t.day ? <><br /><span className="quiet">{K.task(t.who, t.day ? niceDate(t.day) : "")}</span></> : null}</li>)}</ul> : <p>{d.mine ? K.planNone : K.planNoneTheirs}</p>}<Moves><Go to={link("act/plan", "round", id)}>{d.plan.id ? (d.mine ? K.planOpen : K.planOpenTheirs) : K.planMake}</Go></Moves></>}</Card>
    <End key={`${d.standing} ${me?.ending}`} id={id} d={d} again={data.again} /></>}</>; }}</Shown>;
}
function Coaching({ p, arg, link }: PageProps) {
  const list = useAsk<{ id: string; label: string; about: string | null }[]>("coaching.rounds", { project: p.id });
  return <Shown from={list}>{all => { const at = all.find(r => r.id === arg[0]) ?? all[0], name = (r: (typeof all)[number]) => [r.about, r.label].filter(Boolean).join(": "); return at ? <>{all.length > 1 ? <Pick label={K.which} value={at.id} set={v => go(link("act/coaching", v))} options={all.map(r => [r.id, name(r)] as const)} /> : <p className="quiet">{name(at)}</p>}<TalkView key={at.id} id={at.id} link={link} /></> : <Card title={K.none}><p>{K.noneMore}</p></Card>; }}</Shown>;
}
// Under two answers side by side: the talk about that round, for those who can open it.
function Next({ collection, released }: { collection: string; released: string | null }) { const p = useProject(), d = useAsk<{ id: string }[]>("coaching.rounds", p && released ? { project: p.id } : null); return p && d.data?.some(r => r.id === collection) ? <Moves><Go to={`#/p/${p.id}/act/coaching/${collection}`}>{K.toTalk}</Go></Moves> : null; }
export default { slots: { "compare.next": Next }, pages: [{ id: "act/coaching", order: 5, path: true, next: () => "act/plan", open: p => p.may.some(x => ["coaching", "own-coaching"].includes(x)), show: x => <Coaching {...x} /> }], words: { pages } } satisfies PartApp;

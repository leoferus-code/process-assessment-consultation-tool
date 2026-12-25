// Did it help? Three answers next to each other, then a new look, then a decision with its reason.
import { useState } from "react";
import { After, ask, Button, Card, Choices, Field, Go, List, Moves, nameOf, niceDate, Pick, Print, Shown, Slot, Status, useAsk, useDo, W } from "../../app/src/part.tsx";
import type { PageProps, PartApp, Round } from "../../app/src/part.tsx";
import type { Answers, Change, Check, Decision, Goal, GoalAnswer, Measure, Waiting } from "./followup.ts";
import { CHANGE, DECIDE, GOAL, H, numbers, pages, WAITS, WHY } from "./words.ts";

interface Line { id: string; text: string; plan: string; status: string; lookOn: string | null; goal: GoalAnswer; change: Change; waits: Waiting | null; closed: boolean; looks: number }
interface Read { task: { id: string; text: string; status: string; plan: string; planName: string; goal: Goal | null; baseline: { met: number; of: number } | null; measure: Measure | null; lookOn: string | null }; answers: Answers; waits: Waiting | null; from: { title: string; says: string } | null; checks: (Check & { by: string | null; side: string | null })[]; decided: { check: string; decision: Decision; reason: string; at: string; by: string | null }[] }
const makes = (may: string[]) => may.some(x => ["plan:manage", "coaching", "own-coaching"].includes(x)), seesRounds = (may: string[]) => may.some(x => ["setup", "comparisons", "coaching", "team-reports"].includes(x));
const whole = (s: string) => (/^\d{1,7}$/.test(s.trim()) ? Number(s) : undefined);

function Look({ p, d, done, stop }: { p: PageProps["p"]; d: Read; done(): Promise<void>; stop(): void }) {
  const t = d.task, rounds = useAsk<Round[]>("collection.list", seesRounds(p.may) ? { project: p.id } : null);
  const [v, setV] = useState({ met: "", of: "", what: "", note: "", side: "", round: "" }), [told, setTold] = useState<"count" | "cant">("count"), [same, setSame] = useState<"yes" | "no">(t.measure ? "yes" : "no"), work = useDo(), put = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x }), list = (rounds.data ?? []).filter(r => r.released && !r.stopped), met = whole(v.met), of = whole(v.of);
  return <Card title={H.add} cls="chosen"><p>{H.addMore}</p><form onSubmit={e => { e.preventDefault(); void work.run(async () => { await ask("followup.check", { project: p.id, task: t.id, ...(told === "count" ? { met, of } : {}), ...(t.measure && same === "yes" ? { same: true } : v.what.trim() ? { measure: v.what } : {}), ...(v.note.trim() ? { note: v.note } : {}), ...(v.side.trim() ? { side: v.side } : {}), ...(v.round ? { collection: v.round } : {}) }); await done(); }); }}>
    <Choices name="told" legend={H.could} value={told} set={setTold} options={[{ value: "count", label: H.counted }, { value: "cant", label: H.cant, more: H.cantMore }]} />
    {told === "count" ? <><div className="pair"><Field label={H.met} value={v.met} set={put("met")} mode="numeric" required /><Field label={H.of} value={v.of} set={put("of")} mode="numeric" required /></div>{t.measure ? <Choices name="same" legend={H.same} value={same} set={setSame} options={[{ value: "yes", label: H.sameYes(t.measure.text) }, { value: "no", label: H.sameNo }]} /> : null}{!t.measure || same === "no" ? <Field label={H.what} hint={H.whatHint} value={v.what} set={put("what")} /> : null}{!t.baseline ? <p className="quiet">{H.noStart}</p> : null}</> : null}
    <Field label={H.note} hint={W.common.optional} value={v.note} set={put("note")} long /><Field label={H.side} hint={H.sideHint} value={v.side} set={put("side")} long />{list.length ? <Pick label={H.round} value={v.round} set={put("round")} options={[["", H.noRound], ...list.map(r => [r.id, nameOf(r)] as const)]} /> : null}
    <After work={work} /><Moves><Button main submit busy={work.busy} disabled={told === "count" && (met === undefined || of === undefined)}>{H.save}</Button><Button onClick={stop}>{W.common.cancel}</Button></Moves></form></Card>;
}
function Decide({ project, d, done }: { project: string; d: Read; done(): Promise<void> }) {
  const [pick, setPick] = useState<Decision | null>(null), [why, setWhy] = useState(""), work = useDo(), a = d.answers;
  return <Card title={H.decide} cls="chosen"><Choices name="decide" legend={<span className="sr">{H.decide}</span>} value={pick} set={setPick} options={a.next.map(x => ({ value: x, label: DECIDE[x][0], more: DECIDE[x][1] }))} />{a.goal === "not-enough" ? <p className="quiet">{H.needsEvidence}</p> : null}<Field label={H.why} hint={H.whyHint} value={why} set={setWhy} long /><After work={work} /><Moves><Button main busy={work.busy} disabled={!pick || !why.trim()} onClick={() => void work.run(async () => { await ask("followup.decide", { project, task: d.task.id, check: a.check!.id, decision: pick, reason: why }); await done(); })}>{H.save2}</Button></Moves></Card>;
}
function OneTask({ p, id, link }: { p: PageProps["p"]; id: string; link: PageProps["link"] }) {
  const data = useAsk<Read>("followup.read", { project: p.id, task: id }), [adding, setAdding] = useState(false);
  return <Shown from={data}>{d => { const a = d.answers, t = d.task, g = GOAL[a.goal], c = CHANGE[a.change], done = async () => { setAdding(false); await data.again(); };
    return <><Card title={t.text}><p className="quiet">{t.planName}</p>{d.from ? <p>{H.back} <strong>{d.from.title}</strong>. {d.from.says}</p> : null}{d.waits ? <p><Status kind={WAITS[d.waits][0]}>{d.waits === "check-planned" && t.lookOn ? H.lookOn(niceDate(t.lookOn)) : WAITS[d.waits][1]}</Status></p> : null}{adding ? null : <Moves><Button main={d.waits !== "decide"} onClick={() => setAdding(true)}>{H.add}</Button>{makes(p.may) ? <Go to={link("act/plan", t.plan)}>{H.change}</Go> : null}<Print /></Moves>}</Card>
      {adding ? <Look p={p} d={d} done={done} stop={() => setAdding(false)} /> : <div className="grid wide"><Card title={`1. ${H.q1}`}><p className="answer">{a.done ? <Status kind="good">{H.done}</Status> : <Status kind="none">{H.notDone}</Status>}</p></Card>
        <Card title={`2. ${H.q2}`}><p className="answer"><Status kind={g[0]}>{g[1]}</Status></p><p>{t.goal?.text || t.goal?.of ? <><strong>{H.goal}</strong> {t.goal.text} {t.goal.of ? `(${t.goal.met} of ${t.goal.of})` : ""}</> : H.noGoal}</p>{t.goal?.of ? null : <p className="quiet">{H.all}</p>}{a.check ? <p className="quiet">{H.last(niceDate(a.check.at), H.count(a.check.met, a.check.of))}</p> : null}</Card>
        <Card title={`3. ${H.q3}`}><p className="answer"><Status kind={c[0]}>{c[1]}</Status></p>{a.numbers ? <><p>{numbers(a)}</p>{t.measure ? <p className="quiet">{t.measure.text}</p> : null}{a.numbers.small ? <p><Status kind="watch">{H.small}</Status></p> : null}<p><strong>{H.cause}</strong> {H.causeMore}</p></> : <p>{WHY[a.change]}</p>}</Card></div>}
      {d.waits === "decide" && !adding ? <Decide key={a.check!.id} project={p.id} d={d} done={done} /> : null}<Slot name="followup.actions" about={{ project: p.id, task: { id: t.id, text: t.text } }} />
      {d.checks.length ? <Card title={H.before}><ul className="plain">{[...d.checks].reverse().map(k => <li className="block" key={k.id}><strong>{H.looked(niceDate(k.at), k.by)}: {H.count(k.met, k.of)}</strong>{k.measure ? <span className="quiet"> {k.measure.text}</span> : null}<List items={[k.note, k.side].filter(Boolean)} />{d.decided.filter(x => x.check === k.id).map((x, n) => <p key={n}><strong>{H.choice}</strong> {DECIDE[x.decision][0]}. {x.reason} <span className="quiet">{H.looked(niceDate(x.at), x.by)}</span></p>)}</li>)}</ul></Card> : null}<Moves><Go to={link("act/followup")}>{H.list}</Go></Moves></>; }}</Shown>;
}
function All({ p, link }: PageProps) {
  const list = useAsk<Line[]>("followup.list", { project: p.id });
  return <Shown from={list}>{all => (all.length ? <Card title={H.which}><ul className="plain">{all.map(t => <li className="block" key={t.id}><strong>{t.text}</strong> <span className="quiet">{t.plan}</span><p>{t.waits ? <Status kind={WAITS[t.waits][0]}>{t.waits === "check-planned" && t.lookOn ? H.lookOn(niceDate(t.lookOn)) : WAITS[t.waits][1]}</Status> : <Status kind={GOAL[t.goal][0]}>{GOAL[t.goal][1]}</Status>}</p><Moves><a className="button" href={link("act/followup", t.id)} aria-label={`${H.open}: ${t.text}`}>{H.open}</a></Moves></li>)}</ul></Card> : <Card title={H.none}><p>{H.noneMore}</p>{makes(p.may) ? <Moves><Go main to={link("act/plan")}>{H.plan}</Go></Moves> : null}</Card>)}</Shown>;
}
const UnderTask = { order: 60, open: ({ task }: { task: { status?: string } }) => task.status === "completed", show: ({ project, task }: { project: string; task: { id: string } }) => <FollowLink project={project} task={task.id} /> };
// Only for those who may follow it up. For the owner of the task, it stays away.
function FollowLink({ project, task }: { project: string; task: string }) { const list = useAsk<Line[]>("followup.list", { project }), t = list.data?.find(x => x.id === task); return t ? <Moves><Go to={`#/p/${project}/act/followup/${task}`}>{t.closed ? GOAL[t.goal][1] : H.check}</Go></Moves> : null; }
export default {
  pages: [{ id: "act/followup", order: 30, open: () => true, // somebody may be asked to check one task, and have no other rights
     show: x => (x.arg[0] ? <OneTask key={x.arg[0]} p={x.p} id={x.arg[0]} link={x.link} /> : <All {...x} />) }],
  slots: { "task.actions": UnderTask }, words: { pages },
} satisfies PartApp;

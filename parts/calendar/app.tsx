// "Add to my calendar" under a task, and the page for the private link.
import { useState } from "react";
import { After, ask, Button, Card, Choices, Copy, Go, Moves, niceDate, Say, Shown, Sure, TooSlow, useAsk, useDo } from "../../app/src/part.tsx";
import type { PartApp } from "../../app/src/part.tsx";
import { buttonsFor } from "./services.ts";
import { NEUTRAL } from "./event.ts";
import { C, pages } from "./words.ts";

interface Look { title: string; tells: ("name" | "number")[]; neutral: string; day: string | null; time: string | null; buttons: { id: string; own: string; neutral: string }[] }
const LAST = "pact-calendar", last = () => { try { return localStorage.getItem(LAST) ?? undefined; } catch { return undefined; } };
// What this device calls itself. A newer iPad says it is a Mac, and Apple's calendar fits both.
const device = () => `${(navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform ?? ""} ${navigator.userAgent}`;
const time = (t: string) => new Date(`2000-01-01T${t}:00`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function Add({ project, task, done }: { project: string; task: { id: string }; done(): Promise<void> }) {
  const look = useAsk<Look>("calendar.look", { project, task: task.id }), [words, setWords] = useState<"neutral" | "own">("neutral"), [pressed, setPressed] = useState(false);
  return <Shown from={look}>{d => { if (!d.day) return <p>{C.noDate}</p>; const plain = d.tells.length > 0 && words === "neutral", list = buttonsFor(device(), last()), [first, ...rest] = list, take = (id: string) => { setPressed(true); try { localStorage.setItem(LAST, id); } catch { /* it only remembers which button comes first */ } void ask("calendar.took", { project, task: task.id }).then(done, () => {}); };
    const one = (s: (typeof list)[number], main = false) => { const b = d.buttons.find(x => x.id === s.id), to = s.way === "subscribe" ? "#/copy/my-calendar" : b && (plain ? b.neutral : b.own); return to ? <li key={s.id}><a className={`button${main ? " main" : ""}`} href={to} {...(s.way === "address" ? { target: "_blank", rel: "noopener noreferrer" } : s.way === "file" ? { download: s.id === "file" ? "task.ics" : undefined } : {})} onClick={s.way === "subscribe" ? undefined : () => take(s.id)}>{s.name}</a><small>{C.how[s.id]}{main ? ` ${C.first}` : ""}</small></li> : null; };
    return <>{d.tells.length ? <><p className="status-watch">! {d.tells.length > 1 ? C.both : d.tells[0] === "name" ? C.names : C.numbers}</p><Choices name={`words-${task.id}`} legend={C.which} value={words} set={setWords} options={[{ value: "neutral", label: C.neutral(d.neutral), more: C.neutralMore }, { value: "own", label: C.own, more: d.title }]} /></> : null}
      <p>{C.whatGoes(plain ? d.neutral : d.title, `${niceDate(d.day)}${d.time ? ` at ${time(d.time)}` : ""}`)}</p><ul className="ways">{one(first!, true)}</ul><h3>{C.others}</h3><ul className="ways">{rest.map(s => one(s))}</ul><p className="quiet">{C.spare}</p>{pressed ? <Say kind="none">{C.done}</Say> : null}</>; }}</Shown>;
}
function UnderTask({ project, task }: { project: string; task: { id: string; due: string | null; status?: string } }) {
  const [open, setOpen] = useState(false), changed = useAsk<{ task: string; at: string; stopped: boolean; slow?: string }[]>("calendar.changed", { project }), mine = changed.data?.find(c => c.task === task.id), over = task.status === "completed" || task.status === "stopped";
  if (over && !mine) return null;
  return <>{mine?.slow ? <TooSlow parts={[mine.slow]} again={changed.again} /> : mine ? <p className="status-watch">! {mine.stopped ? C.stopped : C.moved(niceDate(mine.at))}</p> : null}{over ? null : <details onToggle={e => setOpen(e.currentTarget.open)}><summary>{C.add}</summary>{open ? <Add project={project} task={task} done={changed.again} /> : null}</details>}</>;
}
function MyCalendar() {
  const state = useAsk<{ link: { made: string; read: string | null } | null; home: boolean }>("calendar.state", {}), [address, setAddress] = useState(""), work = useDo();
  const make = () => void work.run(async () => { const r = await ask<{ address: string }>("calendar.link"); setAddress(r.address); await state.again(); }), cut = () => void work.run(async () => { await ask("calendar.cut"); setAddress(""); await state.again(); return C.cutDone; });
  return <Shown from={state}>{s => <>{s.home ? <Say kind="watch">{C.home}</Say> : null}<Card title={C.link} cls="chosen"><p>{C.linkMore}</p><p>{C.neutralFeed(NEUTRAL)}</p>{address ? <><p><strong>{C.once}</strong></p><p className="key" tabIndex={0} aria-label={C.link}>{address}</p><Moves><Copy text={address}>{C.copy}</Copy><Go to={address.replace(/^https?:/, "webcal:")}>{C.openApple}</Go></Moves><p className="status-watch">! {C.keepSafe}</p></> : <p>{s.link ? <>{C.works(niceDate(s.link.made))} {s.link.read ? C.read(niceDate(s.link.read)) : C.notRead}</> : C.none}</p>}
    <After work={work} /><Moves>{s.link ? <><Sure ask={C.againAsk} yes={C.againYes} onYes={make}>{C.again}</Sure><Sure ask={C.cutAsk} yes={C.cutYes} danger onYes={cut}>{C.cut}</Sure></> : <Button main busy={work.busy} onClick={make}>{C.make}</Button>}</Moves></Card>
    <Card title={C.where}><dl>{Object.entries(C.steps).map(([id, [name, how]]) => <div key={id}><dt>{name}</dt><dd>{how}</dd></div>)}</dl><p className="quiet">{C.slow}</p></Card></>}</Shown>;
}
const KeepUp = () => <Card title={C.keepUp}><p>{C.keepMore}</p><Moves><Go to="#/copy/my-calendar">{C.keepGo}</Go></Moves></Card>;
export default { copyPages: [{ id: "my-calendar", order: 10, open: () => true, show: () => <MyCalendar /> }], slots: { "task.actions": UnderTask, "mine.more": KeepUp, "account.more": KeepUp }, words: { pages } } satisfies PartApp;

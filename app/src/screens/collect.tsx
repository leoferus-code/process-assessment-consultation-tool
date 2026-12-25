// Asking people: rounds, private links, and how far everyone is. And a person's own forms.
import { useState } from "react";
import type { ReactNode } from "react";
import { ask, useAsk, useDo } from "../api.ts";
import { After, Button, Card, Choices, Copy, Field, Go, go, List, Moves, niceDate, Pick, Shown, Status, Sure, upper } from "../parts.tsx";
import type { Kind } from "../parts.tsx";
import { PAGES } from "../pages.tsx";
import type { PageProps } from "../pages.tsx";
import { W } from "../words.ts";
import { Fill } from "./form.tsx";

const R = W.rounds, NEW = "+";
export interface Round { id: string; label: string | null; round: number | null; subject: string | null; scope: string | null; groups: { by: string; name: string }[]; version: string; created: string; released: string | null; stopped: string | null; sent: number; started: number; seats: number; asked: number; outside: boolean; people: { side: string; name: string }[]; release: boolean }
export const isTwoSided = (p: PageProps["p"]) => Boolean(p.kit.organization?.perspectives?.length);
export const roundState = (r: Round, two: boolean): [Kind, string] => (r.stopped ? ["watch", R.state.stopped] : r.released ? ["good", two ? R.state.released : R.state.closed] : ["none", R.state.open]);
export const linkTo = (kind: "f" | "me" | "join", key: string) => `${location.origin}/#/${kind}/${key}`;

// A message PACT writes and a person sends.
export function Message({ title, email, subject, text, link, note }: { title: string; email?: string | null; subject: string; text: string; link: string; note?: string }) {
  const [body, setBody] = useState(text);
  return <Card cls="chosen" title={title}><p>{note ?? R.linkOnce}</p><p className="key">{link}</p><Moves><Copy text={link}>{R.copy}</Copy></Moves><Field label={R.message} long rows={8} value={body} set={setBody} /><p className="soft">{R.nothingSent}</p><Moves><a className="button" href={`mailto:${encodeURIComponent(email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>{R.mail}</a><Copy text={body}>{R.copyMail}</Copy></Moves></Card>;
}

function RoundsPage(props: PageProps) {
  const { p, arg, link } = props, rounds = useAsk<Round[]>("collection.list", { project: p.id }, 30), two = isTwoSided(p);
  if (!p.kit.items?.length) return <Card cls="chosen"><p>{R.noQuestions}</p></Card>;
  return <Shown from={rounds}>{list => { const open = arg[0] ? list.find(r => r.id === arg[0]) : null; return open ? <OneRound {...props} r={open} reload={rounds.again} /> : <>
    <NewRound {...props} list={list} done={async id => { await rounds.again(); go(link("collect/rounds", id)); }} />
    {list.length ? <Card title={R.title}><ul className="queue">{list.map(r => { const [kind, words] = roundState(r, two); return <li key={r.id}><a className="line" style={{ textDecoration: "none" }} href={link("collect/rounds", r.id)}><strong>{r.label}{r.subject && r.subject !== r.label ? <em className="quiet">{r.subject}</em> : null}</strong><span><Status kind={kind}>{words}</Status></span><span>{R.counts(r.sent, r.started)}{r.asked ? <em><Status kind="watch">{R.needs(r.asked)}</Status></em> : null}</span></a></li>; })}</ul></Card> : <p className="quiet">{R.none}</p>}</>; }}</Shown>;
}
function NewRound({ p, list, done }: PageProps & { list: Round[]; done(id: string): Promise<void> }) {
  const work = useDo(), [label, setLabel] = useState(""), [subject, setSubject] = useState(""), [n, setN] = useState("1"), [groups, setGroups] = useState<{ by: string; name: string }[]>([{ by: "", name: "" }]), kinds = [...new Set(list.flatMap(r => r.groups.map(g => g.by)))];
  return <details className="card first" open={!list.length}><summary><span className="title">{R.open}</span><span className="quiet">{R.openMore}</span></summary><form onSubmit={e => { e.preventDefault(); void work.run(async () => { const { collection } = await ask("collection.open", { project: p.id, label, ...(subject.trim() ? { subject: subject.trim() } : {}), ...(/^\d+$/.test(n) ? { round: Number(n) } : {}), groups: groups.filter(g => g.by.trim() && g.name.trim()).map(g => ({ by: g.by.trim(), name: g.name.trim() })) }); await done(collection); }); }}>
    <Field label={R.label} hint={R.labelHint} value={label} set={setLabel} required /><Field label={R.subject} hint={R.subjectHint} value={subject} set={setSubject} />
    <details><summary>{W.common.optional} {R.groups}</summary><Field label={R.number} hint={R.numberHint} type="number" min={1} value={n} set={setN} /><p className="quiet">{R.groupsHint}</p>{groups.map((g, i) => <div className="two even" key={i}><Field label={R.by} hint={kinds.length ? kinds.join(", ") : R.byHint} value={g.by} set={v => setGroups(groups.map((x, k) => (k === i ? { ...x, by: v } : x)))} /><Field label={R.name} hint={R.nameHint} value={g.name} set={v => setGroups(groups.map((x, k) => (k === i ? { ...x, name: v } : x)))} /></div>)}<Moves><Button onClick={() => setGroups([...groups, { by: "", name: "" }])}>{R.addGroup}</Button></Moves></details>
    <After work={work} /><Moves><Button main submit busy={work.busy}>{R.go}</Button></Moves></form></details>;
}

function OneRound(props: PageProps & { r: Round; reload(): Promise<void> }) {
  const { p, r, link, reload } = props, two = isTwoSided(p), [kind, words] = roundState(r, two), work = useDo(), least = p.kit.privacy?.minGroup ?? 2;
  return <><p><a href={link("collect/rounds")}>← {R.back}</a></p><Card title={r.label}><p><Status kind={kind}>{words}</Status></p><p>{R.counts(r.sent, r.started)}</p>{r.subject ? <p className="quiet">{r.subject}</p> : null}{r.groups.length ? <p className="quiet">{r.groups.map(g => `${g.by}: ${g.name}`).join(". ")}</p> : null}{r.stopped ? <p>{R.isStopped}</p> : null}
    {r.released ? <p>{two ? R.isReleased : R.isClosed}</p> : r.stopped ? null : <>{!two && r.sent < least ? <p className="quiet">{R.tooFew(least)}</p> : null}<After work={work} />{r.release ? <Moves><Sure ask={two ? R.releaseSure : R.closeSure} yes={two ? R.releaseYes : R.closeYes} busy={work.busy} onYes={() => void work.run(async () => { await ask("collection.release", { collection: r.id }); await reload(); })}>{two ? R.release : R.close}</Sure></Moves> : null}</>}
    {r.released ? <Moves><Go main to={link("discover")}>{R.seeResults}</Go></Moves> : null}</Card>
    {r.outside ? null : two ? <Sides {...props} /> : <Links {...props} />}</>;
}

interface Seat { side: string; person: string; name: string; email: string | null; account: boolean; link: boolean; opened: boolean; asked: string | null; state: "asked" | "started" | "sent" }
function Sides({ p, r, reload }: PageProps & { r: Round; reload(): Promise<void> }) {
  const seats = useAsk<Seat[]>("seat.list", { collection: r.id }, 30), people = useAsk<{ id: string; name: string; email: string | null; role: string; account: number }[]>("people.list", { project: p.id }), work = useDo(), [links, setLinks] = useState<{ key: string; name: string; email: string | null; join?: boolean }[]>([]), setMade = (m: (typeof links)[number]) => setLinks(l => [m, ...l]), sides = p.kit.organization?.perspectives ?? [], several = (p.kit.collection?.severalObservers as { allowed?: boolean } | undefined)?.allowed === true, minutes = Math.max(1, Math.round((p.kit.items?.length ?? 0) * 0.35)), project = p.name;
  const again = async () => { await Promise.all([seats.again(), people.again(), reload()]); };
  return <>{links.map(made => made.join ? <Message key={made.key} title={R.resultsLink(made.name)} email={made.email} subject={W.people.subject(project)} link={linkTo("join", made.key)} text={R.resultsText(made.name.split(" ")[0]!, project, linkTo("join", made.key))} note={W.people.once} /> : <Message key={made.key} title={R.linkFor(made.name)} email={made.email} subject={R.mailSubject(project)} link={linkTo("me", made.key)} text={R.mailText(made.name.split(" ")[0]!, project, linkTo("me", made.key), minutes)} />)}
    <After work={work} /><Shown from={seats}>{list => <div className="grid wide">{sides.map(side => { const mine = list.filter(s => s.side === side.id); return <Card key={side.id} title={side.label ?? side.id}>
      {mine.length ? <ul className="plain">{mine.map(s => <li className="block" key={s.person}><strong>{s.name}</strong><br /><Status kind={s.asked && s.state !== "sent" ? "watch" : s.state === "sent" ? "good" : "none"}>{s.asked && s.state !== "sent" ? R.wants : R[s.state]}</Status>
        <Moves>{s.link && s.state !== "sent" && !r.released && !r.stopped ? <Sure ask={R.newLinkSure} yes={R.newLinkYes} busy={work.busy} onYes={() => void work.run(async () => { const { key } = await ask("pass.renew", { collection: r.id, perspective: s.side, person: s.person }); setMade({ key, name: s.name, email: s.email }); await again(); })}>{R.newLink}</Sure> : null}
          {s.state === "sent" && r.release && !r.stopped ? <Sure ask={R.reopenSure} yes={R.reopenYes} busy={work.busy} onYes={() => void work.run(async () => { await ask("form.reopen", { collection: r.id, perspective: s.side, person: s.person }); await again(); })}>{R.reopen}</Sure> : null}
          {r.released && !s.account && p.owner && s.link ? <InviteToResults seat={s} role={side.role} busy={work.busy} go={(email, name) => void work.run(async () => { const { key } = await ask("member.invite", { project: p.id, email, role: side.role, person: s.person }); setMade({ key, name, email, join: true }); await again(); })} /> : null}</Moves></li>)}</ul> : <p className="quiet">{R.nobody}</p>}
      {!r.released && !r.stopped && (!mine.length || (several && side.id === p.kit.comparison?.direction.minus)) ? <Shown from={people}>{all => <AskOne side={side} known={all.filter(x => x.role === side.role && !mine.some(s => s.person === x.id))} mustSignIn={(p.kit.collection as { invitation?: { requireSignIn?: boolean } } | undefined)?.invitation?.requireSignIn === true} busy={work.busy} byLink={(person, name, email) => void work.run(async () => { const got = await ask("pass.make", { collection: r.id, perspective: side.id, ...(person ? { person } : { name, ...(email ? { email } : {}) }) }); setMade({ key: got.key, name, email }); await again(); })} byAccount={person => void work.run(async () => { await ask("seat.give", { collection: r.id, perspective: side.id, account: person }); await again(); return W.common.saved; })} />}</Shown> : null}</Card>; })}</div>}</Shown></>;
}
function InviteToResults({ seat, busy, go: make }: { seat: Seat; role: string; busy: boolean; go(email: string, name: string): void }) {
  const [email, setEmail] = useState(seat.email ?? "");
  return <details><summary className="button">{R.results}</summary><form onSubmit={e => { e.preventDefault(); make(email, seat.name); }}><p className="quiet">{R.resultsMore}</p><Field label={R.theirEmail} type="email" value={email} set={setEmail} required /><Moves><Button submit main busy={busy}>{W.people.go}</Button></Moves></form></details>;
}
function AskOne({ side, known, mustSignIn, busy, byLink, byAccount }: { side: { id: string; label?: string }; known: { id: string; name: string; email: string | null; account: number }[]; mustSignIn: boolean; busy: boolean; byLink(person: string | null, name: string, email: string | null): void; byAccount(person: string): void }) {
  const accounts = known.filter(k => k.account), list = mustSignIn ? accounts : known, [who, setWho] = useState(mustSignIn ? accounts[0]?.id ?? "" : NEW), [name, setName] = useState(""), [email, setEmail] = useState(""), [how, setHow] = useState<"link" | "account">("link"), person = list.find(k => k.id === who);
  return <details open={!mustSignIn}><summary><span className="title">{R.ask}</span></summary><form onSubmit={e => { e.preventDefault(); if (person && person.account && (mustSignIn || how === "account")) byAccount(person.id); else byLink(person?.id ?? null, person?.name ?? name, person?.email ?? (email || null)); }}>
    {list.length ? <Pick label={R.askFor(side.label ?? side.id)} value={who} set={setWho} options={[...(mustSignIn ? [] : [[NEW, R.someone] as const]), ...list.map(k => [k.id, k.name] as const)]} /> : null}
    {!person && !mustSignIn ? <><Field label={R.theirName(side.label ?? side.id)} value={name} set={setName} required /><Field label={R.theirEmail} hint={R.emailHint} type="email" value={email} set={setEmail} /></> : null}
    {person?.account && !mustSignIn ? <Choices name={`how-${side.id}`} legend={R.how} value={how} set={setHow} options={[{ value: "link", label: R.byLink }, { value: "account", label: R.byAccount }]} /> : null}
    <Moves><Button main submit busy={busy} disabled={mustSignIn && !person}>{person?.account && (mustSignIn || how === "account") ? R.askAccount : R.make}</Button></Moves></form></details>;
}
function Links({ p, r }: PageProps & { r: Round }) {
  const links = useAsk<{ link: string; role: string | null; closed: number }[]>("link.list", { collection: r.id }), work = useDo(), [fresh, setFresh] = useState<{ key: string; role: string | null; n: number }[]>([]), roles = p.kit.organization?.roles ?? [], name = (id: string | null) => roles.find(x => x.id === id)?.label ?? "", make = (role?: string) => void work.run(async () => { const { key } = await ask("link.make", { collection: r.id, ...(role ? { role } : {}) }); setFresh(l => [{ key, role: role ?? null, n: (links.data?.length ?? 0) + 1 }, ...l]); await links.again(); });
  return <>{fresh.map(made => <Message key={made.key} title={`${made.role ? R.links2(name(made.role)) : R.linkMade}${made.n > 1 ? ` (${made.n})` : ""}`} subject={R.mailSubject(p.name)} link={linkTo("f", made.key)} text={R.mailAll(p.name, linkTo("f", made.key))} />)}
    <Card title={R.links}><p className="quiet">{R.linkAll}</p><After work={work} />{r.released || r.stopped ? null : <Moves>{roles.length ? roles.map(x => <Button key={x.id} busy={work.busy} onClick={() => make(x.id)}>{R.linkRole(x.label)}</Button>) : <Button main busy={work.busy} onClick={() => make()}>{R.linkAny}</Button>}</Moves>}
      <Shown from={links}>{list => <ul className="plain">{list.map((l, n) => <li className="block" key={l.link}><strong>{l.role ? `${name(l.role)} (${n + 1})` : `${R.link} ${n + 1}`}</strong> <Status kind={l.closed || r.released ? "none" : "good"}>{l.closed || r.released ? R.linkClosed : R.linkOpen}</Status>{l.closed || r.released ? null : <Moves><Button busy={work.busy} label={`${R.closeLink}: ${name(l.role)} ${n + 1}`} onClick={() => void work.run(async () => { await ask("link.close", { collection: r.id, link: l.link }); await links.again(); })}>{R.closeLink}</Button></Moves>}</li>)}</ul>}</Shown></Card></>;
}

// ---------- A person's own forms ----------
interface Mine { collection: string; side: string; form: string | null; label: string; subject: string | null; state: "asked" | "started" | "sent"; sent: string | null; released: boolean }
function MinePage({ p, arg, link }: PageProps) {
  const mine = useAsk<Mine[]>("form.mine", { project: p.id }), work = useDo(), [scope, setScope] = useState<Record<string, string>>({});
  if (arg[0] === "form" && arg[1]) return <Fill access={{ form: arg[1] }} exit={() => go(link("collect/mine"))} />;
  return <Shown from={mine}>{list => list.length ? <><After work={work} /><div className="grid wide">{list.map(m => { const side = p.kit.organization?.perspectives?.find(s => s.id === m.side), chooses = p.kit.collection?.scopeSetBy === m.side && m.state === "asked" ? p.kit.collection.scopes ?? [] : [], key = `${m.collection} ${m.side}`; return <Card key={key} title={side?.label ?? m.side}><p>{m.label}{m.subject ? `, ${m.subject}` : ""}</p><p><Status kind={m.state === "sent" ? "good" : m.state === "started" ? "watch" : "none"}>{R[m.state]}{m.sent ? ` ${niceDate(m.sent)}` : ""}</Status></p>
    {chooses.length ? <Choices name={`scope-${key}`} legend={W.form.scope} hint={W.form.scopeMore} options={chooses.map(s => ({ value: s.id, label: s.label }))} value={scope[key] ?? null} set={v => setScope({ ...scope, [key]: v })} /> : null}
    <Moves><Button main={m.state !== "sent"} busy={work.busy} onClick={() => void work.run(async () => { const form = m.form ?? (await ask("seat.begin", { collection: m.collection, perspective: m.side, ...(scope[key] ? { scope: scope[key] } : {}) })).form; go(link("collect/mine", "form", form)); })}>{m.state === "sent" ? W.form.yours : m.state === "started" ? W.form.goOn : W.form.start}</Button>{m.released && p.may.includes("own-comparison") ? <Go to={link("discover")}>{R.seeResults}</Go> : null}</Moves></Card>; })}</div></> : <Card><p>{W.home.nothingMore}</p></Card>}</Shown>;
}

// ---------- Requests for help ----------
interface Asked { id: string; round: string; from: string | null; made: string; question: string; type: string; request: string; issue?: string; impact?: string; priority?: string; history: { status: string; note: string | null; at: string }[] }
function RequestsPage({ p }: PageProps) {
  const Q = W.requests, list = useAsk<Asked[]>("request.list", { project: p.id });
  return <Shown from={list}>{all => all.length ? <div className="stacked">{all.map(r => <OneRequest key={r.id} r={r} p={p} reload={list.again} />)}</div> : <Card title={Q.none}><p>{Q.noneMore}</p></Card>}</Shown>;
}
function OneRequest({ r, p, reload }: { r: Asked; p: PageProps["p"]; reload(): Promise<void> }) {
  const Q = W.requests, statuses = (p.kit.collection?.supportRequests as { statuses?: string[] } | undefined)?.statuses ?? ["received", "in progress", "completed", "declined"], now = r.history.at(-1)?.status ?? "", [status, setStatus] = useState(statuses.find(s => s !== now) ?? now), [note, setNote] = useState(""), work = useDo(), more = [r.issue !== r.request ? r.issue : undefined, r.impact].filter(Boolean) as ReactNode[];
  return <Card title={r.request}><p className="quiet">{Q.from(r.from ?? "", r.round)}. {upper(r.type)}{r.priority ? `, ${r.priority}` : ""}</p>{more.map((m, n) => <p key={n}>{m}</p>)}<p><strong>{Q.about}:</strong> {r.question}</p><p><strong>{Q.now}:</strong> {upper(now)}</p>
    <details><summary>{Q.save}</summary><Pick label={Q.status} value={status} set={setStatus} options={statuses.map(s => [s, upper(s)] as const)} /><Field label={Q.note} hint={Q.noteHint} long value={note} set={setNote} /><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { await ask("request.status", { project: p.id, request: r.id, status, ...(note.trim() ? { note } : {}) }); setNote(""); await reload(); return W.common.saved; })}>{Q.save}</Button></Moves></details>
    {r.history.length > 1 ? <details><summary>{Q.history}</summary><List items={r.history.map(h => `${niceDate(h.at)}: ${upper(h.status)}${h.note ? `. ${h.note}` : ""}`)} /></details> : null}</Card>;
}
PAGES.push(
  { id: "collect/rounds", path: true, open: p => p.may.includes("setup"), show: x => <RoundsPage {...x} /> },
  { id: "collect/mine", path: true, open: p => p.role !== null && p.may.includes("fill-form") && isTwoSided(p), show: x => <MinePage {...x} /> },
  { id: "act/requests", path: true, open: p => p.parts.requests === true && p.may.includes("coaching"), show: x => <RequestsPage {...x} /> });

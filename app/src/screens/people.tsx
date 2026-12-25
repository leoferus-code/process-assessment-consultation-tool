// Who has an account in this project, and what each person may do.
import { useState } from "react";
import { PERMISSIONS } from "../../../engine/src/index.ts";
import { ask, useAsk, useDo } from "../api.ts";
import { After, Button, Card, Choices, Field, List, Moves, niceDate, Pick, Shown, Status, Sure, Tick, useMe } from "../pieces.tsx";
import { PAGES } from "../pages.tsx";
import type { PageProps } from "../pages.tsx";
import { W } from "../words.ts";
import { linkTo, Message } from "./collect.tsx";
import type { Round } from "../results.tsx";

const P = W.people;
type Reach = "all" | { by: string; name: string }[];
interface Member { account: string; name: string; email: string; owner: boolean; role: string | null; allowed: string[]; reach: Reach }
interface Access { role: string; sees?: string; may: string[]; whenAllowed?: string[] }

function ReachPick({ value, set, groups, name }: { value: Reach; set(v: Reach): void; groups: { by: string; name: string }[]; name: string }) {
  const kind = value === "all" ? "all" : value.length ? "groups" : "own", same = (a: { by: string; name: string }, b: { by: string; name: string }) => a.by === b.by && a.name === b.name;
  return <><Choices name={`reach-${name}`} legend={P.reach} value={kind} set={v => set(v === "all" ? "all" : v === "own" ? [] : groups.slice(0, 1))} options={[{ value: "own", label: P.reachOwn }, ...(groups.length ? [{ value: "groups" as const, label: P.reachGroups }] : []), { value: "all", label: P.reachAll }]} />
    {kind === "groups" && value !== "all" ? <fieldset className="gap"><legend className="sr">{P.reachGroups}</legend>{groups.map(g => <Tick key={`${g.by} ${g.name}`} on={value.some(x => same(x, g))} set={on => { const next = on ? [...value, g] : value.filter(x => !same(x, g)); if (next.length) set(next); }}>{g.by}: {g.name}</Tick>)}</fieldset> : null}</>;
}
function PeoplePage({ p }: PageProps) {
  const { me } = useMe(), members = useAsk<Member[]>("member.list", { project: p.id }), waiting = useAsk<{ invitation: string; email: string; owner: number; role: string | null; ends: string }[]>("invitation.list", { project: p.id }), rounds = useAsk<Round[]>("collection.list", { project: p.id }), kit = useAsk<{ privacy?: { access?: Access[] } }>("template.read", { project: p.id }), work = useDo();
  const [email, setEmail] = useState(""), roles = p.kit.organization?.roles ?? [], [role, setRole] = useState(roles[0]?.id ?? "owner"), [reach, setReach] = useState<Reach>([]), [made, setMade] = useState<{ key: string; email: string } | null>(null), label = (id: string | null) => roles.find(r => r.id === id)?.label ?? P.noRole;
  const groups = [...new Map((rounds.data ?? []).flatMap(r => r.groups).map(g => [`${g.by} ${g.name}`, g])).values()], access = kit.data?.privacy?.access ?? [];
  return <>{made ? <Message key={made.key} title={P.ready(made.email)} email={made.email} subject={P.subject(p.name)} link={linkTo("join", made.key)} text={P.text(p.name, linkTo("join", made.key))} note={P.once} /> : null}
    <details className="card"><summary><span className="title">{P.invite}</span></summary><form onSubmit={e => { e.preventDefault(); void work.run(async () => { const owner = role === "owner", { key } = await ask("member.invite", { project: p.id, email, ...(owner ? { owner: true } : { role, reach }) }); setMade({ key, email }); setEmail(""); await waiting.again(); }); }}>
      <Field label={P.email} type="email" value={email} set={setEmail} required /><Choices name="role" legend={P.role} value={role} set={setRole} options={[...roles.map(r => ({ value: r.id, label: r.label, more: access.find(a => a.role === r.id)?.sees })), { value: "owner", label: P.owner, more: P.ownerMore }]} />
      {role !== "owner" ? <ReachPick name="new" value={reach} set={setReach} groups={groups} /> : null}<After work={work} /><Moves><Button main submit busy={work.busy}>{P.go}</Button></Moves></form></details>
    <Shown from={waiting}>{list => list.length ? <Card title={P.open}><ul className="plain">{list.map(i => <li className="block" key={i.invitation}><strong>{i.email}</strong>, {i.owner ? P.owner : label(i.role)}<br /><span className="quiet">{P.until(niceDate(i.ends))}</span><Moves><Button label={`${P.cancel}: ${i.email}`} onClick={() => void work.run(async () => { await ask("invitation.cancel", { project: p.id, invitation: i.invitation }); await waiting.again(); })}>{P.cancel}</Button></Moves></li>)}</ul></Card> : null}</Shown>
    <h2 className="big">{P.members}</h2><Shown from={members}>{list => <div className="grid wide">{list.map(m => <OneMember key={m.account} m={m} p={p} self={m.email === me?.email} label={label} groups={groups} access={access} reload={members.again} />)}</div>}</Shown></>;
}
function OneMember({ m, p, self, label, groups, access, reload }: { m: Member; p: PageProps["p"]; self: boolean; label(id: string | null): string; groups: { by: string; name: string }[]; access: Access[]; reload(): Promise<void> }) {
  const work = useDo(), [role, setRole] = useState(m.owner ? "owner" : m.role ?? ""), [reach, setReach] = useState<Reach>(m.reach), [allowed, setAllowed] = useState(m.allowed), roles = p.kit.organization?.roles ?? [], entry = access.find(a => a.role === (role === "owner" ? m.role : role)), rules = access.find(a => a.role === m.role);
  return <Card title={m.name}><p className="quiet">{m.email}</p><p>{m.owner ? <Status kind="good">{P.owner}</Status> : label(m.role)}{self ? `. ${P.you}` : ""}</p>{!m.owner && rules ? <details><summary>{P.may(label(m.role))}</summary><List items={[...rules.may, ...m.allowed].map(x => PERMISSIONS[x] ?? x)} /></details> : null}<After work={work} />
    {self ? null : <><details><summary>{P.change}</summary><Pick label={P.role} value={role} set={v => { setRole(v); setAllowed([]); }} options={[...(role ? [] : [["", P.noRole] as const]), ...roles.map(r => [r.id, r.label] as const), ["owner", P.owner]]} />{role !== "owner" ? <ReachPick name={m.account} value={reach} set={setReach} groups={groups} /> : null}{role !== "owner" && entry?.whenAllowed?.length ? <fieldset className="gap"><legend>{P.extra}</legend>{entry.whenAllowed.map(x => <Tick key={x} on={allowed.includes(x)} set={on => setAllowed(on ? [...allowed, x] : allowed.filter(y => y !== x))}>{PERMISSIONS[x]}</Tick>)}</fieldset> : null}
      <Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { await ask("member.change", { project: p.id, account: m.account, ...(role === "owner" ? { owner: true } : { owner: false, ...(role ? { role } : {}), reach, allowed }) }); await reload(); return P.saved; })}>{W.common.save}</Button></Moves></details>
      <Moves><Sure danger ask={P.removeSure} yes={P.removeYes} busy={work.busy} onYes={() => void work.run(async () => { await ask("member.remove", { project: p.id, account: m.account }); await reload(); })}>{P.remove}</Sure></Moves></>}</Card>;
}
PAGES.push({ id: "setup/people", order: 10, open: p => p.owner, show: x => <PeoplePage {...x} /> });

// Keeping a project safe: backups, older results, the log, and erasing.
import { useRef, useState } from "react";
import { ask, Trouble, useAsk, useDo } from "../api.ts";
import { After, Button, Card, Field, go, List, Moves, niceDate, saveFile, Shown, Tick, useMe } from "../parts.tsx";
import { PAGES } from "../pages.tsx";
import type { PageProps } from "../pages.tsx";
import { W } from "../words.ts";

const S = W.setup;
interface Format { fields?: { name: string; type: string; named?: boolean }[] }
export function Restore() {
  const { reload } = useMe(), work = useDo(), pick = useRef<HTMLInputElement>(null), [file, setFile] = useState<{ text: string; made: string; forms: number } | null>(null), [back, setBack] = useState<{ project: string; giveAccessAgain: { email: string; owner: boolean; role: string | null }[] } | null>(null);
  return <Card title={S.restore}><p>{S.backMore}</p><input ref={pick} type="file" hidden aria-label={S.choose} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void work.run(async () => { const text = await f.text(), look = await ask("backup.look", { file: text }); setFile({ text, made: look.made, forms: look.counts.forms }); }); }} /><After work={work} />
    {back ? <><p>✓ {S.back}</p>{back.giveAccessAgain.length ? <><p>{S.again}</p><List items={back.giveAccessAgain.map(a => `${a.email}. ${S.was(a.owner ? W.people.owner : a.role ?? W.people.noRole)}`)} /></> : null}<Moves><Button main onClick={() => go(`#/p/${back.project}/setup/people`)}>{W.pages["setup/people"]!.next![0]}</Button></Moves></> : file ? <><p>{S.holds(niceDate(file.made), file.forms)}</p><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { setBack(await ask("backup.restore", { file: file.text })); await reload(); })}>{S.go}</Button><Button onClick={() => setFile(null)}>{W.common.cancel}</Button></Moves></> : <Moves><Button onClick={() => pick.current?.click()}>{S.choose}</Button></Moves>}</Card>;
}
function SafePage({ p }: PageProps) {
  const { me, reload } = useMe(), work = useDo(), erase = useDo(), bring = useDo(), [name, setName] = useState(""), pick = useRef<HTMLInputElement>(null), [format, setFormat] = useState<Format | null>(null), [text, setText] = useState(""), [by, setBy] = useState<string[]>([]), [got, setGot] = useState<{ found: number; rounds: { added: number }[]; unreadable: string[]; leftOut: string[] } | null>(null), words = (format?.fields ?? []).filter(f => f.type === "text" && !f.named).map(f => f.name);
  return <>{me?.keeper ? <Card title={S.backup}><p>{S.backupMore}</p><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { const { file } = await ask("backup.make", { project: p.id }); saveFile(`${p.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.pact-backup`, file, "text/plain"); return S.made; })}>{S.make}</Button></Moves></Card> : null}
    {!p.kit.organization?.perspectives?.length && !p.kit.privacy?.anonymous ? <Card title={S.bring}><p>{S.bringMore}</p><Moves><Button onClick={() => pick.current?.click()}>{S.format}</Button></Moves><input ref={pick} type="file" hidden accept=".json,application/json" aria-label={S.format} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void bring.run(async () => { try { const x = JSON.parse(await f.text()) as Format; setFormat(x); setBy([]); } catch { throw new Trouble(0, W.build.bring.broken); } }); }} />{words.length ? <fieldset><legend>{S.by}</legend>{words.map(w => <Tick key={w} on={by.includes(w)} set={v => setBy(v ? [...by, w] : by.filter(x => x !== w))}>{w}</Tick>)}</fieldset> : null}<Field label={S.text} long rows={5} value={text} set={setText} /><After work={bring} />
      {got ? <><p>✓ {S.found(got.found, got.rounds.reduce((n, r) => n + r.added, 0))}{got.unreadable.length ? ` ${S.bad(got.unreadable.length)}` : ""}</p>{got.leftOut.length ? <p className="quiet">{S.left} {got.leftOut.join(", ")}</p> : null}</> : null}<Moves><Button busy={bring.busy} disabled={!format || !text.trim() || !by.length} onClick={() => void bring.run(async () => { setGot(await ask("results.bring", { project: p.id, format, text, roundFor: by })); })}>{S.bringGo}</Button></Moves></Card> : null}
    <Card title={S.erase}><p>! {S.eraseMore}</p><Field label={S.type} hint={p.name} value={name} set={setName} /><After work={erase} /><Moves><Button danger disabled={name !== p.name} busy={erase.busy} onClick={() => void erase.run(async () => { await ask("project.erase", { project: p.id, typeTheName: name }); await reload(); go("#/"); })}>{S.eraseGo}</Button></Moves></Card></>;
}
function LogPage({ p }: PageProps) {
  const log = useAsk<{ at: string; account: string | null; what: string; about: string | null }[]>("log.read", { project: p.id }), members = useAsk<{ account: string; name: string }[]>("member.list", { project: p.id });
  return <Shown from={log}>{list => <Card title={S.log}><p className="quiet">{S.logMore}</p><ul className="results">{list.map((l, n) => <li key={n}><strong>{l.what}</strong><br /><span className="quiet">{niceDate(l.at)}, {l.at.slice(11, 16)} UTC. {members.data?.find(m => m.account === l.account)?.name ?? S.someone}</span></li>)}</ul></Card>}</Shown>;
}
PAGES.push({ id: "setup/safe", open: p => p.owner, show: x => <SafePage {...x} /> }, { id: "setup/log", open: p => p.owner, show: x => <LogPage {...x} /> });

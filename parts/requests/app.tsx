// Requests for help: asked in the form, and followed up here.
import { useState } from "react";
import type { ReactNode } from "react";
import type { Item, Template } from "../../engine/src/index.ts";
import { After, ask, Button, Card, Field, List, Moves, niceDate, Pick, Shown, upper, useAsk, useDo, W } from "../../app/src/part.tsx";
import type { CardProps, PageProps, PartApp } from "../../app/src/part.tsx";
import { cards, D, pages } from "./words.ts";

interface Asked { id: string; round: string; from: string | null; made: string; question: string; type: string; request: string; issue?: string; impact?: string; priority?: string; history: { status: string; note: string | null; at: string }[] }
function RequestsPage({ p }: PageProps) {
  const Q = D, list = useAsk<Asked[]>("request.list", { project: p.id });
  return <Shown from={list}>{all => all.length ? <div className="stacked">{all.map(r => <OneRequest key={r.id} r={r} p={p} reload={list.again} />)}</div> : <Card title={Q.none}><p>{Q.noneMore}</p></Card>}</Shown>;
}
function OneRequest({ r, p, reload }: { r: Asked; p: PageProps["p"]; reload(): Promise<void> }) {
  const Q = D, statuses = (p.kit.collection?.supportRequests as { statuses?: string[] } | undefined)?.statuses ?? ["received", "in progress", "completed", "declined"], now = r.history.at(-1)?.status ?? "", [status, setStatus] = useState(statuses.find(s => s !== now) ?? now), [note, setNote] = useState(""), work = useDo(), more = [r.issue !== r.request ? r.issue : undefined, r.impact].filter(Boolean) as ReactNode[];
  return <Card title={r.request}><p className="quiet">{Q.from(r.from ?? "", r.round)}. {upper(r.type)}{r.priority ? `, ${r.priority}` : ""}</p>{more.map((m, n) => <p key={n}>{m}</p>)}<p><strong>{Q.about}:</strong> {r.question}</p><p><strong>{Q.now}:</strong> {upper(now)}</p>
    <details><summary>{note.trim() ? Q.answerOpen : Q.answer}</summary><Pick label={Q.status} value={status} set={setStatus} options={statuses.map(s => [s, upper(s)] as const)} /><Field label={Q.note} hint={Q.noteHint} long value={note} set={setNote} /><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { await ask("request.status", { project: p.id, request: r.id, status, ...(note.trim() ? { note } : {}) }); setNote(""); await reload(); return W.common.saved; })}>{Q.save}</Button></Moves></details>
    {r.history.length > 1 ? <details><summary>{Q.history}</summary><List items={r.history.map(h => `${niceDate(h.at)}: ${upper(h.status)}${h.note ? `. ${h.note}` : ""}`)} /></details> : null}</Card>;
}
// ---------- In the form ----------
function AskHelp({ q, form, access, call }: { call: typeof ask; q: Item; form: { kit: Template }; access: object }) {
  const F = D.form, kinds = (form.kit.collection?.supportRequests as { types?: string[] } | undefined)?.types ?? [], work = useDo(), [type, setType] = useState(kinds[0] ?? ""), [what, setWhat] = useState("");
  return <details className="card"><summary><span className="title">{F.help}</span></summary>{kinds.length ? <Pick label={F.helpKind} value={type} set={setType} options={kinds.map(k => [k, upper(k)] as const)} /> : null}<Field label={F.helpWhat} long value={what} set={setWhat} /><After work={work} /><Moves><Button busy={work.busy} disabled={!what.trim()} onClick={() => void work.run(async () => { await call("form.help", { ...access, item: q.id, type: type || "help", request: what }); setWhat(""); return F.helpAdded; })}>{F.helpAdd}</Button></Moves></details>;
}
interface Told { id: string; request: string; history: { status: string; note: string | null }[] }
const Followed = ({ form }: { form: { requests: Told[] } }) => <Card title={D.form.requests}><List cls="spaced" items={form.requests.map(r => <><strong>{r.request}</strong><br />{D.form.status}: {upper(r.history.at(-1)?.status ?? "")}{r.history.at(-1)?.note ? `. ${r.history.at(-1)!.note}` : ""}</>)} /></Card>;
function RequestsCard({ p }: CardProps) { const list = useAsk<Asked[]>("request.list", { project: p.id }); return <Shown from={list}>{all => <><p className="number">{all.filter(r => !["completed", "declined", "done"].includes(r.history.at(-1)?.status ?? "")).length}</p><p>{pages["act/requests"]!.tab}</p></>}</Shown>; }

export default {
  pages: [{ id: "act/requests", order: 20, path: true, open: p => p.may.includes("coaching"), show: x => <RequestsPage {...x} /> }],
  cards: [{ type: "requests", order: 130, open: () => true, show: x => <RequestsCard {...x} /> }],
  slots: {
    "form.question": { open: ({ form }: { form: { may: { ask: boolean } } }) => form.may.ask, show: AskHelp },
    "form.sent": { open: ({ form }: { form: { requests?: Told[] } }) => Boolean(form.requests?.length), show: Followed },
  },
  words: { pages, cards },
} satisfies PartApp;

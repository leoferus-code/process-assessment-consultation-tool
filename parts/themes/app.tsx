// The page and the card for grouped comments.
import { useState } from "react";
import { groupMinimum } from "../../engine/src/index.ts";
import { After, ask, Button, Card, Field, Moves, NotYet, Pick, PickRound, Print, Shown, Tick, useAsk, useDo, useRound, W } from "../../app/src/part.tsx";
import type { CardProps, PageProps, PartApp } from "../../app/src/part.tsx";
import { pages, T } from "./words.ts";

interface Themes { themes: { label: string; atLeast: number; quote: string | null }[]; someHidden: boolean }
const ThemesView = ({ d }: { d: Themes }) => <>{d.themes.length ? <div className="grid wide">{d.themes.map(x => <Card key={x.label} title={x.label}>{x.quote ? <blockquote>{x.quote}</blockquote> : null}</Card>)}</div> : <p>{T.none}</p>}{d.someHidden ? <p className="quiet">{T.some}</p> : null}</>;
function ThemesPage({ p, arg, link }: PageProps) {
  const { rounds, list, at } = useRound(p, arg, r => r.released !== null && !r.stopped), data = useAsk<Themes>("themes.read", at ? { collection: at.id } : null), [open, setOpen] = useState(false);
  return <Shown from={rounds}>{() => at ? <><PickRound list={list} at={at} to={v => link("discover/themes", v)} /><p className="lead">{T.lead(groupMinimum(p.kit))}</p><Shown from={data}>{d => <><ThemesView d={d} />{p.owner ? open ? <GroupComments key={at.id} p={p} id={at.id} done={async () => { setOpen(false); await data.again(); }} /> : <Moves><Button main={!d.themes.length} onClick={() => setOpen(true)}>{d.themes.length ? T.change : T.make}</Button><Print /></Moves> : <Moves><Print /></Moves>}</>}</Shown></> : <NotYet p={p} round={(rounds.data ?? []).find(r => !r.released && !r.stopped)} link={link} />}</Shown>;
}
function GroupComments({ p, id, done }: { p: PageProps["p"]; id: string; done(): Promise<void> }) {
  const all = useAsk<{ id: string; item: string; text: string }[]>("comments.read", { collection: id }), [picked, setPicked] = useState<string[]>([]), [name, setName] = useState(""), [quote, setQuote] = useState(""), [made, setMade] = useState<{ label: string; comments: string[]; quote?: string }[]>([]), work = useDo();
  return <Card title={T.read}><p>{T.readMore}</p><Shown from={all}>{list => <>{made.length ? <><h3>{T.list}</h3><ul className="plain">{made.map((m, n) => <li className="block" key={n}><strong>{m.label}</strong>, {T.picked(m.comments.length)} <Button label={`${W.common.remove}: ${m.label}`} onClick={() => setMade(made.filter((_, i) => i !== n))}>{W.common.remove}</Button></li>)}</ul><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { await ask("themes.save", { collection: id, themes: made }); await done(); })}>{T.save}</Button></Moves></> : null}
    {[...new Set(list.map(c => c.item))].map(q => <fieldset className="gap" key={q}><legend>{p.kit.items?.find(i => i.id === q)?.text ?? q}</legend>{list.filter(c => c.item === q).map(c => <Tick key={c.id} on={picked.includes(c.id)} set={v => { setPicked(v ? [...picked, c.id] : picked.filter(x => x !== c.id)); if (!v && quote === c.id) setQuote(""); }}>{c.text}</Tick>)}</fieldset>)}
    <Field label={T.name} hint={T.picked(picked.length)} value={name} set={setName} />{picked.length ? <Pick label={T.quote} value={quote} set={setQuote} options={[["", T.noQuote], ...picked.map(x => [x, (list.find(c => c.id === x)?.text ?? "").slice(0, 60)] as const)]} /> : null}<Moves><Button disabled={!picked.length || !name.trim()} onClick={() => { setMade([...made, { label: name.trim(), comments: picked, ...(quote ? { quote } : {}) }]); setPicked([]); setName(""); setQuote(""); }}>{T.add}</Button></Moves></>}</Shown></Card>;
}
function ThemesCard({ round }: CardProps) { const d = useAsk<Themes>("themes.read", round ? { collection: round.id } : null); return round ? <Shown from={d}>{x => <ThemesView d={x} />}</Shown> : <p className="quiet">{W.part.emptyCard}</p>; }

export default {
  pages: [{ id: "discover/themes", order: 60, path: true, open: p => p.may.includes("totals"), show: x => <ThemesPage {...x} /> }],
  cards: [{ type: "themes", order: 90, open: () => true, show: x => <ThemesCard {...x} /> }],
  words: { pages, cards: { themes: "What people said most" } },
} satisfies PartApp;

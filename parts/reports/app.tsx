// Reports that were kept. Each is drawn by the part it came from.
import { useState } from "react";
import type { Template } from "../../engine/src/index.ts";
import { After, ask, Button, Card, Field, Go, Moves, niceDate, Print, Shown, Slot, useAsk, useDo, W } from "../../app/src/part.tsx";
import type { PageProps, PartApp } from "../../app/src/part.tsx";
import { cards, D, pages } from "./words.ts";

interface Saved { id: string; title: string; kind: string; collections: string[]; made: string; versions: string[]; round: string }
function ReportsPage({ p, arg, link }: PageProps) {
  const S = D.reports, list = useAsk<Saved[]>("report.list", { project: p.id }), at = list.data?.find(r => r.id === arg[0]), one1 = useAsk<{ kind: string; result: any; versions: string[] }>("report.read", at ? { report: at.id } : null), kit = useAsk<{ kit: Template }>("report.kit", at ? { report: at.id } : null);
  return <Shown from={list}>{all => at ? <><p><a href={link("discover/reports")}>← {S.back}</a></p><Card title={at.title}><p>{S.made(niceDate(at.made))}. {at.round}. {W.discover.version(at.versions.join(", "))}</p><p className="quiet">{S.never}</p></Card><Shown from={kit}>{k => <Shown from={one1}>{r => <Slot name={`report.${r.kind}`} about={{ t: k.kit, id: at.collections[0]!, result: r.result }}><Card title={D.cant}><p>{D.cantMore}</p></Card></Slot>}</Shown>}</Shown><Moves><Print /></Moves></> : all.length ? <Card><ul className="plain">{all.map(r => <li className="block" key={r.id}><strong>{r.title}</strong><br /><span className="quiet">{S.made(niceDate(r.made))}. {r.round}</span><Moves><Go to={link("discover/reports", r.id)}>{S.open}</Go></Moves></li>)}</ul></Card> : <Card title={S.none}><p>{S.noneMore}</p></Card>}</Shown>;
}
// On a page with results: keep them as they are now.
function Freeze({ collection, kind, name }: { collection: string; kind: string; name: string }) {
  const work = useDo(), [label, setLabel] = useState(name);
  return <details><summary>{D.freeze}</summary><Field label={D.freezeName} value={label} set={setLabel} /><After work={work} /><Moves><Button busy={work.busy} disabled={!label.trim()} onClick={() => void work.run(async () => { await ask("report.freeze", { collection, kind, title: label }); return D.frozen; })}>{D.freezeGo}</Button></Moves></details>;
}

const may = (p: PageProps["p"]) => p.may.includes("comparisons") || p.may.includes("team-reports");
export default {
  pages: [{ id: "discover/reports", order: 110, open: may, show: x => <ReportsPage {...x} /> }],
  slots: { "result.keep": Freeze },
  words: { pages, cards },
} satisfies PartApp;

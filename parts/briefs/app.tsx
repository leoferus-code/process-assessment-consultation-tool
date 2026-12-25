// One set of numbers, and the answer to one question.
import { runBrief } from "../../engine/src/index.ts";
import type { teamFacts, Template } from "../../engine/src/index.ts";
import { Bar, round, Shown, Status, useAsk, useKit, W } from "../../app/src/part.tsx";
import type { CardProps, PartApp } from "../../app/src/part.tsx";
import { cards, D, pages } from "./words.ts";

type Facts = ReturnType<typeof teamFacts>;
// One set of numbers, and the answer to one question. It always says what the rule needs, and what it can't tell.
function BriefCard({ t, id, facts }: { t: Template; id: string; facts: Facts | null }) {
  const b = t.briefs?.find(x => x.id === id);
  if (!b?.rules?.length || !facts?.columns.length) return <p className="quiet">{W.part.emptyCard}</p>;
  const areas = facts.everyone.sections.filter(s => s.score !== null).map(s => ({ id: s.id, label: s.name, score: s.score!, validResponses: Math.max(0, ...facts.items.filter(i => t.items?.find(q => q.id === i.id)?.section === s.id).map(i => i.everyone!.total)) })), groups = facts.columns.filter(c => c.scores.overall !== null).map(c => ({ id: c.names.join(), label: c.names.join(" + "), score: c.scores.overall!, count: c.count }));
  const next = b.nextStep ? <p><strong>{D.next}.</strong> {String(b.nextStep)}</p> : null;
  return <>{runBrief({ rules: b.rules }, { areas, groups: groups.length ? groups : [{ id: "-", label: "-", score: 0 }], checks: Object.fromEntries((b.rules.flatMap(r => (r.kind === "gap" ? r.checkFirst ?? [] : []))).map(c => [c, false])) }).map((r, n) => {
    if (r.kind === "areas") { const low = r.areas.filter(a => a.status !== "clear").sort((a, c) => a.score - c.score), a = low.find(x => x.status === "flagged") ?? low[0]; return <div key={n}>{!a ? <p><Status kind="good">{D.clear}</Status></p> : <><p><Status kind={a.status === "flagged" ? "bad" : "watch"}>{a.status === "flagged" ? D.flagged(a.label) : D.few}</Status></p><Bar label={a.label} value={a.score} /><p className="quiet">{r.rule.explain} {W.discover.people(a.validResponses ?? 0)}.</p></>}{a?.status === "flagged" ? next : null}</div>; }
    if (groups.length < 2) return <p key={n} className="quiet">{W.part.emptyCard}</p>;
    return <div key={n}><p><Status kind={r.level ? "watch" : "good"}>{r.level ? D.apart(r.high.label, r.low.label, round(r.gap)) : D.agree}</Status></p>{[r.high, r.low].map(g => <Bar key={g.id} label={g.label} value={g.score} />)}<p className="quiet">{r.rule.explain} {r.level ? D.notCause : ""}</p>{r.level ? next : null}</div>;
  })}</>;
}
function Shows({ p, t, card, round: at }: CardProps) { const f = useAsk<{ facts?: Facts }>("teams.read", at ? { collection: at.id } : null), old = useKit(p, at); return at ? <Shown from={f}>{x => <BriefCard t={{ ...(old ?? t), briefs: t.briefs ?? [] }} id={card.brief ?? ""} facts={x.facts ?? null} />}</Shown> : <p className="quiet">{W.part.emptyCard}</p>; }

export default {
  // One card for each question somebody wants to decide.
  cards: [{ type: "brief", order: 100, size: "full", use: "decide", open: (t, on) => on("scores") && (t.briefs ?? []).some(b => b.rules?.length), kinds: t => (t.briefs ?? []).filter(b => b.rules?.length).map(b => ({ label: String(b.label ?? b.id), set: { brief: b.id } })), show: x => <Shows {...x} /> }],
  words: { pages, cards },
} satisfies PartApp;

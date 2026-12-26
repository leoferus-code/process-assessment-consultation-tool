// The small pieces every screen is made of. A color never stands alone: there is always a sign and a word.
import { createContext, useContext, useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import qrcode from "qrcode-generator";
import { Trouble } from "./api.ts";
import { useDo } from "./api.ts";
import type { Asked } from "./api.ts";
import { W } from "./words.ts";

export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// A moment shows as the day it was on the reader's own clock. A day without a time stays that day.
export const niceDate = (v?: string | null) => (v && /^\d{4}-\d\d-\d\d/.test(v) ? new Date(/^.{10}T.*Z$/.test(v) ? v : `${v.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : v || "");
// The same day as 2026-01-31, for a spreadsheet.
export const dayOf = (v?: string | null) => { if (!v || !/^.{10}T.*Z$/.test(v)) return (v ?? "").slice(0, 10); const d = new Date(v); return [String(d.getFullYear()).padStart(4, "0"), ...[d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, "0"))].join("-"); };
export const round = (n: number, places = 0) => { const p = 10 ** places; return Math.round((n + 1e-9) * p) / p; };
export const go = (hash: string) => { location.hash = hash; };

export function Button({ children, main, on, danger, plain, full, busy, disabled, onClick, submit, label, id }: { children: ReactNode; main?: boolean; on?: boolean; danger?: boolean; plain?: boolean; full?: boolean; busy?: boolean; disabled?: boolean; onClick?: () => void; submit?: boolean; label?: string; id?: string }) {
  return <button id={id} type={submit ? "submit" : "button"} className={`button${main ? " main" : ""}${on ? " on" : ""}${danger ? " danger" : ""}${plain ? " quiet-one" : ""}${full ? " full" : ""}`} aria-pressed={on} aria-busy={busy || undefined} aria-label={label} disabled={disabled} onClick={onClick}>{on ? "✓ " : ""}{busy ? W.common.working : children}</button>;
}
export const Go = ({ to, children, main, full }: { to: string; children: ReactNode; main?: boolean; full?: boolean }) => <a className={`button${main ? " main" : ""}${full ? " full" : ""}`} href={to}>{children}</a>;
export const Moves = ({ children }: { children: ReactNode }) => <div className="moves">{children}</div>;
export const Card = ({ title, children, cls = "", id }: { title?: ReactNode; children?: ReactNode; cls?: string; id?: string }) => <section className={`card ${cls}`} id={id}>{title ? <h2>{title}</h2> : null}{children}</section>;
export const List = ({ items, cls }: { items: ReactNode[]; cls?: string }) => <ul className={cls}>{items.map((x, n) => <li key={n}>{x}</li>)}</ul>;
export type Kind = "good" | "watch" | "bad" | "none";
export const SIGN: Record<Kind, string> = { good: "✓", watch: "!", bad: "✕", none: "–" };
export const Status = ({ kind, children }: { kind: Kind; children: ReactNode }) => <strong className={`status-${kind}`}><span aria-hidden="true">{SIGN[kind]}</span> {children}</strong>;
export const Bar = ({ label, value, max = 100, shown, hot }: { label: ReactNode; value: number; max?: number; shown?: string; hot?: boolean }) => <div className={`barline${hot ? " hot" : ""}`}><span>{label}</span><span className="track" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, (100 * value) / max))}%` }} /></span><strong>{shown ?? `${round(value)}%`}</strong></div>;

export function Head({ title, lead, over, children }: { title: string; lead?: ReactNode; over?: ReactNode; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} · PACT`; }, [title]);
  return <header>{over ? <p className="quiet">{over}</p> : null}<h1 tabIndex={-1}>{title}</h1>{lead ? <p className="lead">{lead}</p> : null}{children}</header>;
}
// What went wrong, in plain words. Every problem shows where to look.
export function Oops({ trouble, retry }: { trouble: Trouble | null; retry?: () => void }) {
  if (!trouble) return null;
  const more = trouble.problems.filter(p => p.at);
  return <div className="say bad" role="alert"><p><strong>✕ {more.length ? W.errors.look : trouble.message}</strong></p>{more.length ? <ul>{more.map((p, n) => <li key={n}>{p.message}{p.at ? <span className="hint"> {W.common.where(p.at)}</span> : null}</li>)}</ul> : null}{retry ? <Moves><Button onClick={retry}>{W.common.tryAgain}</Button></Moves> : null}</div>;
}
export const Say = ({ kind = "good", children }: { kind?: Kind; children?: ReactNode }) => <div className={`say ${kind === "none" ? "" : kind}`} role="status">{children ? <p>{SIGN[kind]} {children}</p> : null}</div>;
export const After = ({ work }: { work: ReturnType<typeof useDo> }) => <>{work.said ? <Say>{work.said}</Say> : null}<Oops trouble={work.trouble} /></>;
// Something a part would have shown came too late. The page says so, instead of leaving it out without a word.
export function TooSlow({ parts, again }: { parts?: string[] | undefined; again(): Promise<void> }) { const work = useDo(); return parts?.length ? <div className="say watch" role="status"><p>! {W.part.slow(parts.join(", "))}</p><Moves><Button busy={work.busy} onClick={() => void work.run(again)}>{W.common.tryAgain}</Button></Moves><Oops trouble={work.trouble} /></div> : null; }
export const Waiting = () => <p className="wait" role="status">{W.common.loading}</p>;
// Shows what was asked for, or says that it is on its way, or what went wrong.
export function Shown<T>({ from, children }: { from: Asked<T>; children: (data: T) => ReactNode }) {
  if (from.trouble) return <Oops trouble={from.trouble} retry={from.again} />;
  return from.data === null ? <Waiting /> : <>{children(from.data)}</>;
}

interface FieldBasics { label: ReactNode; hint?: ReactNode; wrong?: string | undefined; id?: string }
function useField({ hint, wrong, id }: FieldBasics) { const own = useId(), key = id ?? own; return { key, described: [hint ? `${key}-hint` : "", wrong ? `${key}-wrong` : ""].filter(Boolean).join(" ") || undefined }; }
const Around = ({ k, label, hint, wrong, children }: { k: string; label: ReactNode; hint?: ReactNode; wrong?: string | undefined; children: ReactNode }) => <div className="field"><label htmlFor={k} className="field-label">{label}</label>{hint ? <span className="hint" id={`${k}-hint`}>{hint}</span> : null}{children}{wrong ? <p className="error-text" id={`${k}-wrong`}>✕ {wrong}</p> : null}</div>;
export function Field({ value, set, type = "text", long, rows = 2, auto = "off", mode, max, min, required, onBlur, placeholder, ...b }: FieldBasics & { value: string; set: (v: string) => void; type?: string; long?: boolean; rows?: number; auto?: string; mode?: "numeric" | "decimal" | "email"; max?: number | string; min?: number | string; required?: boolean; onBlur?: () => void; placeholder?: string }) {
  const { key, described } = useField(b), shared = { id: key, value, "aria-describedby": described, "aria-invalid": b.wrong ? true : undefined, required, onBlur, placeholder, onChange: (e: { target: { value: string } }) => set(e.target.value) };
  return <Around k={key} label={b.label} hint={b.hint} wrong={b.wrong}>{long ? <textarea {...shared} rows={rows} /> : <input {...shared} type={type} autoComplete={auto} inputMode={mode} max={max} min={min} autoCapitalize={type === "email" ? "off" : undefined} />}</Around>;
}
export function Pick({ value, set, options, ...b }: FieldBasics & { value: string; set: (v: string) => void; options: (readonly [string, string])[] }) {
  const { key, described } = useField(b);
  return <Around k={key} label={b.label} hint={b.hint} wrong={b.wrong}><select id={key} value={value} aria-describedby={described} onChange={e => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Around>;
}
// Large cards to tap. "many" lets a person tick several.
export function Choices<T extends string>({ legend, hint, options, value, set, many, name }: { legend: ReactNode; hint?: ReactNode; options: { value: T; label: ReactNode; more?: ReactNode }[]; value: T | T[] | null; set: (v: T) => void; many?: boolean; name: string }) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return <fieldset><legend>{legend}{hint ? <span className="hint"> {hint}</span> : null}</legend>{options.map(o => <label key={o.value} className={`choice${on(o.value) ? " picked" : ""}`}><input type={many ? "checkbox" : "radio"} name={name} checked={on(o.value)} onChange={() => set(o.value)} /><span>{o.label}{o.more ? <small>{o.more}</small> : null}</span></label>)}</fieldset>;
}
export const Tick = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) => <label className={`choice${on ? " picked" : ""}`}><input type="checkbox" checked={on} onChange={e => set(e.target.checked)} /><span>{children}</span></label>;

// A picture code a phone camera can read. The words beside it say the same.
export function PictureCode({ text, label }: { text: string; label: string }) {
  const code = qrcode(0, "M"); code.addData(text); code.make();
  const size = code.getModuleCount(), dark: string[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) dark.push(`M${x + 4} ${y + 4}h1v1h-1z`);
  return <div className="picture"><svg viewBox={`0 0 ${size + 8} ${size + 8}`} role="img" aria-label={label} shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${size + 8}v${size + 8}H0z`} /><path fill="#04102A" d={dark.join("")} /></svg></div>;
}
export function Copy({ text, children }: { text: string; children: ReactNode }) {
  const spot = useRef<HTMLSpanElement>(null);
  return <><Button onClick={async () => { try { await navigator.clipboard.writeText(text); if (spot.current) spot.current.textContent = W.common.copied; } catch { if (spot.current) spot.current.textContent = W.common.copyByHand; } }}>{children}</Button> <span ref={spot} role="status" className="status-good" /></>;
}
export function saveFile(name: string, text: string, type = "application/json") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }

// Asks once more before something that can't be undone. The question stands beside the button, not in a window on top.
export function Sure({ ask, yes, children, danger, onYes, busy }: { ask: ReactNode; yes: string; children: ReactNode; danger?: boolean; onYes: () => void; busy?: boolean }) {
  const box = useRef<HTMLDetailsElement>(null);
  return <details className="sure" ref={box}><summary className={`button${danger ? " danger" : ""}`}>{children}</summary><div className="say watch"><p>! {ask}</p><Moves><Button danger={danger} main={!danger} busy={busy} onClick={() => { onYes(); if (box.current) box.current.open = false; }}>{yes}</Button><Button onClick={() => { if (box.current) { box.current.open = false; box.current.querySelector("summary")?.focus(); } }}>{W.common.noGoBack}</Button></Moves></div></details>;
}

export interface Me { name: string; email: string; twoStep: boolean; keeper: boolean; projects: { id: string; name: string; example: number; owner: number; role: string | null }[] }
export const Session = createContext<{ me: Me | null; reload(): Promise<void> }>({ me: null, reload: async () => {} });
export const useMe = () => useContext(Session);

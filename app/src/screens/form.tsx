// The form, one question at a time, made for a phone. It works with a link and no account, or after signing in.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { needsFor, questionsNow, scaleOf } from "../../../engine/src/index.ts";
import type { Item, Template } from "../../../engine/src/index.ts";
import { ask, Trouble, troubleOf, useAsk, useDo } from "../api.ts";
import { After, Button, Card, Choices, Field, Head, List, Moves, niceDate, Oops, PictureCode, Pick, round, Say, Shown, Status, upper, Waiting } from "../pieces.tsx";
import { W } from "../words.ts";

const F = W.form;
type Value = string | number | string[];
export interface Welcome { project: string; purpose: string; intro: string | string[] | null; disclaimer: string; round: string; subject: string | null; sideLabel: string | null; direction: string | null; roleLabel: string | null; questions: number; minutes: number; anonymous: boolean; minGroup: number; named: boolean; releasedBy: string | null; seenBy: string[]; stages: { id: string; label: string }[]; scopes: { id: string; label: string }[] }
interface Request { id: string; item: string; type: string; request: string; history: { status: string; note: string | null; at: string }[] }
export interface Form { state: string; revision: number; answers: Record<string, Value | { missing: string } | null>; notes: Record<string, string>; questions: Item[]; welcome: Welcome; stage: string | null; scope: string | null; side: string | null; role: string | null; kit: Template; notesStay: boolean; anonymous: boolean; evidencePrompt: string | null; leftOut: number; may: { result: boolean; ask: boolean }; requests: Request[] }

// What this browser keeps: which device key belongs to which link, and private notes. Nothing else.
const shelf = {
  get(k: string): string | null { try { return localStorage.getItem(`pact:${k}`); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(`pact:${k}`, v); } catch { /* a private window may refuse. The form still works until it is closed. */ } },
  drop(...keys: string[]) { try { for (const k of keys) localStorage.removeItem(`pact:${k}`); } catch { /* nothing was kept */ } },
};

export function Know({ w }: { w: Welcome }) {
  const lines: ReactNode[] = [F.questions(w.questions, w.minutes)];
  if (w.subject) lines.push(F.about(w.subject));
  if (w.sideLabel) { lines.push(F.otherSide); if (w.releasedBy) lines.push(F.released(w.releasedBy)); if (w.seenBy.length) lines.push(F.seen(w.seenBy.join(", "))); }
  else if (w.anonymous) lines.push(F.anonymous(w.minGroup));
  else { if (w.roleLabel && !w.named) lines.push(F.roleOnly(w.roleLabel)); lines.push(w.named ? F.official : F.group(w.minGroup)); if (w.seenBy.length) lines.push(F.seen(w.seenBy.join(", "))); }
  lines.push(F.drafts, F.keep);
  return <Card title={F.know}><List items={lines} /></Card>;
}
const Intro = ({ w }: { w: Welcome }) => <>{w.purpose ? <p className="lead">{w.purpose}</p> : null}{(Array.isArray(w.intro) ? w.intro : w.intro ? [w.intro] : []).map((t, n) => <p key={n}>{t}</p>)}{w.direction ? <p>{w.direction}</p> : null}</>;
function Settings({ w, stage, scope, setStage, setScope }: { w: Welcome; stage: string; scope: string; setStage(v: string): void; setScope(v: string): void }) {
  return <>{w.stages.length ? <Choices name="stage" legend={F.stage} options={w.stages.map(s => ({ value: s.id, label: s.label }))} value={stage} set={setStage} /> : null}{w.scopes.length ? <Choices name="scope" legend={F.scope} hint={w.sideLabel ? F.scopeMore : undefined} options={w.scopes.map(s => ({ value: s.id, label: s.label }))} value={scope} set={setScope} /> : null}</>;
}
const Phone = ({ children }: { children: ReactNode }) => <div className="phone">{children}</div>;

// ---------- Ways in ----------

// A private link for one person. Opening it uses nothing up. Only tapping "yes" does.
export function PassPage({ link }: { link: string }) {
  const [device, setDevice] = useState(() => shelf.get(`pass:${link}`)), look = useAsk<{ state: string; name?: string; asked?: boolean } & Welcome>("pass.look", device ? null : { key: link }), work = useDo(), [scope, setScope] = useState("");
  if (device) return <Fill access={{ key: device }} link={`me/${link}`} forget={() => shelf.drop(`pass:${link}`)} />;
  if (look.trouble?.status === 404) return <Closed title={F.gone} more={F.goneMore} />;
  return <Shown from={look}>{l => l.state === "sent" ? <Closed title={F.sentElsewhere} more={F.sentMore} /> : l.state === "closed" ? <Closed title={F.closed} more={F.closedMore} />
    : l.state === "taken" ? <Phone><Head title={F.taken} /><p>{F.takenMore}</p>{l.asked || work.said ? <Say>{F.asked}</Say> : <><After work={work} /><Moves><Button busy={work.busy} onClick={() => void work.run(async () => { await ask("pass.ask", { key: link }); return F.asked; })}>{F.askNew}</Button></Moves></>}<p className="quiet">{F.askedNote}</p></Phone>
    : <Phone><Head title={F.isYou(l.name ?? "")} over={l.project} /><Intro w={l} /><Know w={l} /><Settings w={l} stage="" scope={scope} setStage={() => {}} setScope={setScope} /><After work={work} />
      <Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { if (l.scopes.length && !scope) throw new Trouble(0, F.pickFirst); const { key } = await ask("pass.start", { key: link, ...(scope ? { scope } : {}) }); shelf.set(`pass:${link}`, key); setDevice(key); })}>{F.yesStart}</Button></Moves><p className="quiet">{F.notMe}</p>{l.disclaimer ? <p className="note">{l.disclaimer}</p> : null}</Phone>}</Shown>;
}
// One link for many people.
export function LinkPage({ link }: { link: string }) {
  const [device, setDevice] = useState(() => shelf.get(`link:${link}`)), [again, setAgain] = useState<string | null>(null), look = useAsk<{ state: string } & Welcome>("link.look", device ? null : { link }), work = useDo(), [scope, setScope] = useState(""), [stage, setStage] = useState("");
  if (device) return <Fill access={{ key: device }} link={`f/${link}`} forget={() => shelf.drop(`link:${link}`)} more={form => <Moves>{form.anonymous ? null : <Button onClick={() => { setAgain(device); setDevice(null); }}>{F.againSame}</Button>}<Button onClick={() => { setAgain(null); setDevice(null); }}>{F.again}</Button></Moves>} />;
  if (look.trouble?.status === 404) return <Closed title={F.gone} more={F.goneMore} />;
  return <Shown from={look}>{l => l.state === "closed" ? <Closed title={F.closed} more={F.closedMore} /> : <Phone><Head title={F.begin} over={l.project} /><Intro w={l} /><Know w={l} /><Settings w={l} stage={stage} scope={scope} setStage={setStage} setScope={setScope} /><After work={work} />
    <Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { if ((l.stages.length && !stage) || (l.scopes.length && !scope)) throw new Trouble(0, F.pickFirst); const { key } = await ask("form.begin", { link, ...(stage ? { stage } : {}), ...(scope ? { scope } : {}), ...(again ? { again } : {}) }); shelf.set(`link:${link}`, key); setDevice(key); })}>{F.start}</Button></Moves>{l.disclaimer ? <p className="note">{l.disclaimer}</p> : null}</Phone>}</Shown>;
}
// The picture code from another device leads here.
export function ArrivePage({ move, from }: { move: string; from: string[] }) {
  const [kind, link] = from, place = link && kind === "me" ? `pass:${link}` : link && kind === "f" ? `link:${link}` : `move:${move}`, [device, setDevice] = useState<string | null>(() => shelf.get(`move:${move}`)), work = useDo();
  if (device) return <Fill access={{ key: device }} link={link ? `${kind}/${link}` : undefined} forget={() => shelf.drop(place, `move:${move}`)} />;
  return <Phone><Head title={F.here} lead={F.hereMore} /><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { try { const { key } = await ask("form.arrive", { move }); shelf.set(`move:${move}`, key); shelf.set(place, key); setDevice(key); } catch (e) { throw troubleOf(e).status === 404 ? new Trouble(404, F.hereGone) : e; } })}>{F.hereGo}</Button></Moves></Phone>;
}
const Closed = ({ title, more }: { title: string; more: string }) => <Phone><Head title={title} /><p>{more}</p></Phone>;

// ---------- Filling in ----------

const has = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length) && !(typeof v === "object" && !Array.isArray(v));
export function Fill({ access: given, link, forget, more, exit }: { access: { key: string } | { form: string }; link?: string | undefined; forget?: () => void; more?: (f: Form) => ReactNode; exit?: () => void }) {
  const same = JSON.stringify(given), access = useMemo(() => JSON.parse(same) as typeof given, [same]), from = useAsk<Form>("form.read", access);
  if (from.trouble?.status === 404) return <Closed title={F.taken} more={F.takenMore} />;
  if (from.trouble) return <Oops trouble={from.trouble} retry={from.again} />;
  if (!from.data) return <Waiting />;
  return from.data.state === "draft" ? <Questions key={from.data.revision} form={from.data} access={access} link={link} reload={from.again} exit={exit} /> : <Sent form={from.data} access={access} more={more} exit={exit} forget={forget} />;
}

export function Questions({ form, access, link, reload, exit, call = ask }: { call?: typeof ask;  form: Form; access: { key: string } | { form: string }; link?: string | undefined; reload(): Promise<void>; exit?: (() => void) | undefined }) {
  const id = "key" in access ? access.key : access.form, noteKey = `notes:${id.slice(0, 16)}`, lateKey = `late:${id.slice(0, 16)}`, setting = { ...(form.stage ? { stage: form.stage } : {}), ...(form.scope ? { scope: form.scope } : {}), ...(form.side ? { perspective: form.side } : {}) }, kit = useMemo<Template>(() => ({ ...form.kit, items: form.questions }), [form]);
  // What was written last time but never reached PACT, because the page closed without a connection.
  const late = useMemo<{ answers: Record<string, Value>; notes: Record<string, string> } | null>(() => { try { return JSON.parse(shelf.get(lateKey) ?? "null"); } catch { return null; } }, [lateKey]), filled = (v: object) => Object.fromEntries(Object.entries(v).filter(([, x]) => has(x)));
  const [answers, setAnswers] = useState<Record<string, Value>>(() => filled({ ...form.answers, ...late?.answers }) as Record<string, Value>), [notes, setNotes] = useState<Record<string, string>>(() => (form.notesStay ? JSON.parse(shelf.get(noteKey) ?? "{}") : { ...form.notes, ...late?.notes }));
  const now = questionsNow(kit, setting, answers), first = now.findIndex(q => !has(answers[q.id])), [at, setAt] = useState(first < 0 ? now.length : first), [saving, setSaving] = useState<"" | "saving" | "saved" | "waiting">(""), [note, setNote] = useState(""), work = useDo(), [moving, setMoving] = useState<{ move: string } | null>(null), title = useRef<HTMLHeadingElement>(null), opened = useRef(false);

  // Saving goes one after another, and always sends the newest. A lost connection is tried again, and nothing is overwritten.
  const newest = useRef({ answers, notes, seen: { answers: filled(form.answers) as Record<string, Value>, notes: form.notes }, tried: [] as string[], revision: form.revision, dirty: late !== null, busy: null as Promise<void> | null, timer: 0 }); newest.current.answers = answers; newest.current.notes = notes;
  const save = useCallback(async (keep = false): Promise<void> => {
    const n = newest.current; clearTimeout(n.timer);
    if (n.busy) await n.busy;
    if (!n.dirty) return;
    n.dirty = false; setSaving("saving"); const sent = { answers: n.answers, notes: form.notesStay ? {} : Object.fromEntries(Object.entries(n.notes).filter(([, v]) => v.trim())) };
    if (keep) shelf.set(lateKey, JSON.stringify(sent)); // a closing page may not finish
    n.busy = (async () => {
      try { n.revision = (await call("form.save", { ...access, revision: n.revision, answers: sent.answers, ...(form.notesStay ? {} : { notes: sent.notes }) }, { keep })).revision; n.seen = sent; shelf.drop(lateKey); setSaving("saved"); }
      catch (e) { const t = troubleOf(e); n.dirty = true; shelf.set(lateKey, JSON.stringify(sent));
        if (t.status === 409) { // Saved already, with the reply lost on the way, or changed in another window. What was typed here always stays.
          let now: Form; try { now = await call<Form>("form.read", access); } catch { setSaving("waiting"); n.timer = window.setTimeout(() => void save(), 5000); return; }
          if (now.state !== "draft") { shelf.drop(lateKey); await reload(); return; }
          const join = <T,>(mine: Record<string, T>, was: Record<string, T>, theirs: Record<string, T>) => { const out = { ...theirs }; for (const k of new Set([...Object.keys(mine), ...Object.keys(was)])) if (JSON.stringify(mine[k]) !== JSON.stringify(was[k])) { if (mine[k] === undefined) delete out[k]; else out[k] = mine[k]!; } return out; };
          const theirs = { answers: filled(now.answers) as Record<string, Value>, notes: now.notes }, own = [...n.tried, JSON.stringify([sent.answers, sent.notes])].includes(JSON.stringify([theirs.answers, theirs.notes])); n.tried = [];
          n.answers = join(n.answers, n.seen.answers, theirs.answers); if (!form.notesStay) n.notes = join(n.notes, n.seen.notes, theirs.notes); setAnswers(n.answers); setNotes(n.notes); if (!own) setNote(F.changedElsewhere);
          n.seen = theirs; n.revision = now.revision; n.timer = window.setTimeout(() => void save(), 50); return;
        }
        if (t.status === 0 || t.status >= 500 || t.status === 429) { n.tried = [...n.tried.slice(-5), JSON.stringify([sent.answers, sent.notes])]; setSaving("waiting"); n.timer = window.setTimeout(() => void save(), 5000); return; } setSaving(""); throw t; }
      finally { n.busy = null; }
    })();
    await n.busy;
  }, [access, form.notesStay, reload, call]);
  const touch = () => { const n = newest.current; n.dirty = true; clearTimeout(n.timer); setSaving(""); n.timer = window.setTimeout(() => void save().catch(e => { void work.run(async () => { throw e; }); }), 700); };
  useEffect(() => { if (newest.current.dirty) void save().catch(() => {}); }, [save]);
  useEffect(() => { const leave = () => { if (document.visibilityState === "hidden") void save(true).catch(() => {}); }; document.addEventListener("visibilitychange", leave); return () => { document.removeEventListener("visibilitychange", leave); clearTimeout(newest.current.timer); void save(true).catch(() => {}); }; }, [save]);
  useEffect(() => { if (opened.current) { scrollTo(0, 0); title.current?.focus({ preventScroll: true }); } opened.current = true; }, [at]);

  const set = (q: Item, v: Value | undefined) => { setAnswers(a => { const b = { ...a }; if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) delete b[q.id]; else b[q.id] = v; return b; }); touch(); };
  const setNoteFor = (q: Item, v: string) => { setNotes(x => { const y = { ...x, [q.id]: v }; if (form.notesStay) shelf.set(noteKey, JSON.stringify(y)); return y; }); if (!form.notesStay) touch(); };
  const need = (q: Item) => (form.side && has(answers[q.id]) && !Array.isArray(answers[q.id]) ? needsFor(kit, q, form.side, answers[q.id] as string | number)[0] : undefined), missing = now.filter(q => need(q)?.required && !notes[q.id]?.trim()), blank = now.filter(q => !has(answers[q.id])), done = now.length - blank.length;
  const step = Math.min(at, now.length), saved = saving ? <p className="quiet" role="status">{saving === "saving" ? F.saving : saving === "saved" ? `✓ ${F.saved}` : `! ${F.notSaved}`}</p> : <p className="quiet" role="status">&nbsp;</p>;
  const there = moving ? `${location.origin}/#/m/${moving.move}${link ? `/${link}` : ""}` : "";
  const footer = <><details className="card"><summary><span className="title">{F.move}</span></summary>{moving ? <><p>{F.moveMore}</p><PictureCode text={there} label={F.movePicture} /><p>{F.moveLink}</p><p className="key">{there}</p></> : <Moves><Button busy={work.busy} onClick={() => void work.run(async () => { await save(); setMoving(await call("form.move", access)); })}>{F.move}</Button></Moves>}</details></>;

  const Top = call === ask ? "h1" : "h2"; // inside another page there is already a main heading
  const go2 = (n: number) => { setAt(Math.max(0, Math.min(now.length, n))); void save().catch(() => {}); };
  const jump = (list: Item[]) => <ul className="plain">{list.map(q => <li key={q.id}><Button full onClick={() => go2(now.indexOf(q))}>{q.title as string ?? q.text}</Button></li>)}</ul>;
  const send = () => void work.run(async () => {
    try { await save(); await call("form.send", { ...access, revision: newest.current.revision }); }
    catch (e) { // The answer may have been lost on the way back. Look before trying again, so nothing is sent twice.
      const t = troubleOf(e); if (t.status !== 0 && t.status !== 409 && t.status < 500) throw t;
      const look = await call<Form>("form.read", access); if (look.state === "draft") throw t.status === 409 ? new Trouble(409, F.changedElsewhere) : t;
    }
    await reload();
  });
  if (step >= now.length) return <Phone><p className="quiet">{form.welcome.sideLabel ?? form.welcome.project}</p><Top tabIndex={-1} ref={title}>{F.check}</Top>{note ? <Say kind="watch">{note}</Say> : null}
    {missing.length ? <Card cls="chosen" title={<Status kind="watch">{F.needNotes(missing.length)}</Status>}><p>{F.needMore}</p>{jump(missing)}</Card> : <Card cls="chosen" title={<Status kind="good">{F.ready}</Status>}><p>{F.readyMore}</p></Card>}
    {blank.length ? <Card title={F.blank(blank.length)}><p>{F.blankMore}</p>{jump(blank)}</Card> : null}
    <details className="card"><summary><span className="title">{F.yours}</span></summary><Answers kit={kit} questions={now} answers={answers} notes={form.notesStay ? {} : notes} /></details>
    <After work={work} />{saved}<Moves>{missing.length ? null : <Button main busy={work.busy} onClick={send}>{F.send}</Button>}<Button onClick={() => go2(now.length - 1)}>{F.toQuestions}</Button>{exit ? <Button onClick={() => void save().finally(exit)}>{F.exit}</Button> : null}</Moves>{"key" in access ? footer : null}</Phone>;

  const q = now[step]!, section = kit.sections?.find(s => s.id === q.section), wanted = need(q), tip = (kit.content || []).find(c => c.type === "section-tip" && c.section === q.section && !form.side), areas = (kit.sections || []).filter(s => now.some(x => x.section === s.id));
  return <Phone><div><p className="quiet">{[F.of(step + 1, now.length), section?.name].filter(Boolean).join(". ")}</p><div className="meter" aria-hidden="true"><i className="fill" style={{ "--done": `${(100 * step) / now.length}%` } as never} /></div></div>{note ? <Say kind="watch">{note}</Say> : null}
    <Top className="ask" tabIndex={-1} ref={title} id="question">{q.title ? <>{q.title as string}</> : q.text}</Top>{q.title ? <p>{q.text}</p> : null}{q.askWhen ? <p className="quiet">{F.follow}</p> : null}{q.critical ? <p><Status kind="watch">{F.important}</Status></p> : null}
    <AnswerField key={q.id} kit={kit} q={q} value={answers[q.id]} set={v => set(q, v)} />
    {q.anchors ? <details className="card"><summary><span className="title">{F.means}</span></summary><List cls="spaced" items={Object.entries(q.anchors as Record<string, string>).reverse().map(([v, x]) => <><strong>{scaleOf(kit, q)?.options.find(o => String(o.value) === v)?.label ?? v}.</strong> {x}</>)} /></details> : null}
    {tip ? <p className="note"><strong>{F.tip}.</strong> {String(tip.text)}</p> : null}
    {form.side ? <Field key={`note-${q.id}`} label={wanted?.required ? F.noteNeeded : F.note} hint={[wanted ? upper(wanted.need) : "", form.evidencePrompt ?? ""].filter(Boolean).join(". ")} long value={notes[q.id] ?? ""} set={v => setNoteFor(q, v)} /> : form.notesStay ? <details className="card"><summary><span className="title">{F.note}</span></summary><Field key={`note-${q.id}`} label={F.noteDevice} long value={notes[q.id] ?? ""} set={v => setNoteFor(q, v)} /></details> : null}
    {form.may.ask ? <AskHelp key={`help-${q.id}`} q={q} call={call} access={access} kinds={(kit.collection?.supportRequests as { types?: string[] } | undefined)?.types ?? []} /> : null}
    <After work={work} />{saved}<Moves><Button main onClick={() => go2(step + 1)}>{step === now.length - 1 ? F.check : F.next}</Button>{step ? <Button onClick={() => go2(step - 1)}>{F.back}</Button> : null}{exit ? <Button onClick={() => void save().finally(exit)}>{F.exit}</Button> : null}</Moves>
    <details className="card areas"><summary><span className="title">{F.progress(done, now.length)}</span><span className="quiet">{F.jump}</span></summary><div className="options">{areas.map(s => { const mine = now.filter(x => x.section === s.id), full = mine.filter(x => has(answers[x.id])).length; return <Button full key={s.id} onClick={() => go2(now.indexOf(mine.find(x => !has(answers[x.id])) ?? mine[0]!))}>{full === mine.length ? "✓ " : ""}{s.name}: {full} / {mine.length}</Button>; })}<Button full onClick={() => go2(now.length)}>{F.check}</Button></div></details>{"key" in access ? footer : null}</Phone>;
}

function AnswerField({ kit, q, value, set }: { kit: Template; q: Item; value: Value | undefined; set(v: Value | undefined): void }) {
  const [typed, setTyped] = useState(value === undefined ? "" : String(value)), scale = scaleOf(kit, q), said = q.text ?? "";
  if (q.type === "text") return <Field label={F.yourAnswer} long rows={4} value={typed} set={v => { setTyped(v); set(v.trim() ? v : undefined); }} />;
  if (q.type === "number") { const n = Number(typed.replace(",", ".")), wrong = typed.trim() && (isNaN(n) || (q.min !== undefined && n < q.min) || (q.max !== undefined && n > q.max)) ? `${q.min ?? "…"} – ${q.max ?? "…"}` : undefined; return <Field label={q.unit ? `${F.number}, ${q.unit}` : F.number} mode="decimal" wrong={wrong} value={typed} set={v => { setTyped(v); const x = Number(v.replace(",", ".")); set(v.trim() && !isNaN(x) && (q.min === undefined || x >= q.min) && (q.max === undefined || x <= q.max) ? x : undefined); }} />; }
  if (q.type === "date") return <Field label={F.dateField} type="date" value={typed} set={v => { setTyped(v); set(v || undefined); }} />;
  if (!scale?.options.length) return <p className="quiet">{F.noChoices}</p>;
  const options = scale.options.map(o => ({ value: String(o.value), label: <strong>{o.label}</strong>, more: o.meaning as string | undefined })), real = (v: string) => scale.options.find(o => String(o.value) === v)!.value as Value;
  if (q.type === "many") { const list = (Array.isArray(value) ? value : []) as string[]; return <Choices name={`q-${q.id}`} many legend={<span className="sr">{said}</span>} hint={F.many} options={options} value={list.map(String)} set={v => set((list.some(x => String(x) === v) ? list.filter(x => String(x) !== v) : [...list, real(v)]) as string[])} />; }
  return <Choices name={`q-${q.id}`} legend={<span className="sr">{said}</span>} options={options} value={value === undefined ? null : String(value)} set={v => set(real(v))} />;
}
function AskHelp({ q, access, kinds, call }: { call: typeof ask; q: Item; access: object; kinds: string[] }) {
  const work = useDo(), [type, setType] = useState(kinds[0] ?? ""), [what, setWhat] = useState("");
  return <details className="card"><summary><span className="title">{F.help}</span></summary>{kinds.length ? <Pick label={F.helpKind} value={type} set={setType} options={kinds.map(k => [k, upper(k)] as const)} /> : null}<Field label={F.helpWhat} long value={what} set={setWhat} /><After work={work} /><Moves><Button busy={work.busy} disabled={!what.trim()} onClick={() => void work.run(async () => { await call("form.help", { ...access, item: q.id, type: type || "help", request: what }); setWhat(""); return F.helpAdded; })}>{F.helpAdd}</Button></Moves></details>;
}
export function said(kit: Template, q: Item, v: unknown): string {
  if (!has(v)) return F.unanswered;
  const scale = scaleOf(kit, q), one = (x: unknown) => scale?.options.find(o => String(o.value) === String(x))?.label ?? String(x);
  return Array.isArray(v) ? v.map(one).join(", ") : q.type === "date" ? niceDate(String(v)) : `${one(v)}${q.type === "number" && q.unit ? ` ${q.unit}` : ""}`;
}
const Answers = ({ kit, questions, answers, notes }: { kit: Template; questions: Item[]; answers: Record<string, unknown>; notes: Record<string, string> }) => <dl>{questions.map(q => <div key={q.id}><dt>{q.text}</dt><dd>{said(kit, q, answers[q.id])}{notes[q.id]?.trim() ? <><br /><span className="soft">{notes[q.id]}</span></> : null}</dd></div>)}</dl>;

function Sent({ form, access, more, exit, forget }: { form: Form; access: { key: string } | { form: string }; more?: ((f: Form) => ReactNode) | undefined; exit?: (() => void) | undefined; forget?: (() => void) | undefined }) {
  const id = "key" in access ? access.key : access.form, kit = { ...form.kit, items: form.questions }, result = useAsk<{ overall: number | null; level: string | null; sections: { id: string; name: string; score: number | null }[] }>("result.own", form.may.result ? access : null), [clear, setClear] = useState(false), setting = { ...(form.stage ? { stage: form.stage } : {}), ...(form.scope ? { scope: form.scope } : {}), ...(form.side ? { perspective: form.side } : {}) };
  if (clear) return <Phone><Head title={F.cleared} /></Phone>;
  return <Phone><Head title={F.sent} over={form.welcome.project} /><Card cls="chosen"><p><Status kind="good">{F.sentMore}</Status></p><p>{form.side ? F.otherSide : form.anonymous ? F.sentAnon : ""}</p></Card>
    {result.data && result.data.overall !== null ? <Card title={F.result}><p className="number">{round(result.data.overall)}%{result.data.level ? `, ${result.data.level}` : ""}</p><List items={result.data.sections.filter(s => s.score !== null).map(s => `${s.name}: ${round(s.score!)}%`)} /><p className="quiet">{F.resultMore}</p></Card> : null}
    {form.requests.length ? <Card title={F.requests}><List cls="spaced" items={form.requests.map(r => <><strong>{r.request}</strong><br />{F.status}: {upper(r.history.at(-1)?.status ?? "")}{r.history.at(-1)?.note ? `. ${r.history.at(-1)!.note}` : ""}</>)} /></Card> : null}
    <details className="card"><summary><span className="title">{F.yours}</span></summary><p className="quiet">{F.readOnly}</p><Answers kit={kit} questions={questionsNow(kit, setting, form.answers)} answers={form.answers} notes={form.notes} /></details>
    {more?.(form)}{exit ? <Moves><Button main onClick={exit}>{W.common.back}</Button></Moves> : <Card><p className="quiet">{F.clearMore}</p><Moves><Button onClick={() => { forget?.(); shelf.drop(`notes:${id.slice(0, 16)}`, `late:${id.slice(0, 16)}`); setClear(true); }}>{F.clear}</Button></Moves></Card>}</Phone>;
}

// The screens of the AI part: the wizard, the question an AI app asks, what a project allows, and the buttons at a finding.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { After, ask, Button, Card, Choices, Copy, Empty, Field, go, Go, List, Moves, niceDate, Pick, PickRound, Say, Shown, Slot, Status, Sure, Tick, Trouble, useAsk, useDo, useMe, useProject, useRound, W } from "../../app/src/part.tsx";
import type { Me, PageProps, PartApp } from "../../app/src/part.tsx";
import { dayHere } from "./day.ts";
import { pages, T } from "./words.ts";

const LONG = { wait: 95 }; // an AI may take longer than the rest of PACT
interface Need { id: "key" | "address"; label: string; hint: string; needed: boolean; start?: string }
interface OneStep { say: string; link?: string }
interface Company { id: string; way: "key" | "own" | "pretend"; name: string; about: string; cost: string; needs: Need[]; steps: OneStep[]; example: { model: string; needs: string; link: string; checked: string } | null }
interface Guide { id: string; name: string; who: string; online: boolean; address: "address" | "command"; steps: OneStep[] }
interface Who { app: string; name: string | null; says: string; hosts: string[]; here: boolean; proven: boolean }
interface Still { projects: { project: string; name: string; use: boolean; names: boolean; comments: boolean; apps: boolean; appNames: boolean; appComments: boolean }[]; others: number }
interface CopyState { on: Still; ownServer: boolean; providers: Company[]; guides: Guide[]; most: number; now: { provider: string; name: string; model: string; address: string | null; most: number; used: number } | null; apps: { on: boolean; each: number; address: string; online: boolean; allowed: string[]; waiting: string[]; in: (Who & { account: string; person: string; since: string })[] } }
interface Flag { is: "number" | "word" | "change" | "outside" | "source" | "no-source" | "name" | "link" | "language"; said?: string }
interface Written { use: string; parts: { text: string; more: string | null; from: string[]; flags: Flag[]; numbers?: { shown: string; name: string }[]; sure?: boolean }[]; usable: boolean; held: number; letters?: number; by?: { name: string; model: string; pretend: boolean } }
interface Look { instruction: string; data: string; empty: boolean; heldBack: number; letters: number; leftOut: number; why: string | null; say: string | null }
type Link = (...arg: string[]) => string;

// ---------- Small pieces ----------
const Steps = ({ list }: { list: OneStep[] }) => <ol className="ai-steps">{list.map((s, n) => <li key={n}>{s.say}{s.link ? <><br /><a href={s.link} target="_blank" rel="noreferrer">{T.opens} {new URL(s.link).hostname} {T.newTab}</a></> : null}</li>)}</ol>;
const flagSays = (f: Flag) => { const say = T.flag[f.is]; return typeof say === "string" ? say : say(f.said ?? ""); };
const Flags = ({ list }: { list: Flag[] }) => (list.length ? <ul className="plain">{list.map((f, i) => <li key={i}><Status kind="watch">{flagSays(f)}</Status></li>)}</ul> : null);
const By = ({ a }: { a: Written }) => (a.by ? <p className="quiet"><span aria-hidden="true">✎</span> {a.by.pretend ? T.byPretend : T.byAi(a.by.name, a.by.model)}</p> : null);
// A sentence with a mark can be used only after a person says that they checked it.
const useChecked = (a: Written | null) => { const [done, set] = useState<number[]>([]); useEffect(() => set([]), [a]); return { done, tick: (n: number, on: boolean) => set(on ? [...done, n] : done.filter(k => k !== n)), ready: !!a && a.parts.length > 0 && a.parts.every((x, n) => !x.flags.length || done.includes(n)) }; };
function Text({ a, checked, children }: { a: Written; checked?: ReturnType<typeof useChecked>; children?: ReactNode }) {
  return <div className="ai-text"><By a={a} />{a.letters ? <p><Status kind="watch">{T.letters(a.letters)}</Status></p> : null}{a.usable ? null : <Say kind="watch"><strong>{T.bad}</strong> {T.badMore}</Say>}
    {a.parts.map((x, n) => <div key={n} className={x.flags.length ? "ai-marked" : undefined}><p>{x.text}</p>{x.more ? <p className="quiet">{T.because} {x.more}</p> : null}{x.numbers?.length ? <p className="quiet">{T.numbers(x.numbers)}</p> : null}<Flags list={x.flags} />{x.flags.length && checked ? <Tick on={checked.done.includes(n)} set={on => checked.tick(n, on)}>{T.sure}</Tick> : null}</div>)}{children}</div>;
}
// First what it says, for a reader. Then the message itself, letter for letter.
interface Fact1 { id: string; what?: string; wrote?: string; numbers?: { name: string; value: string | number | null; unit?: string }[] }
// Why AI can't help here, and where that can be changed. Only the owner of the project has that page.
const CHANGE = ["names", "comments", "letters"];
function Reason({ project, why, say }: { project: string | undefined; why: string; say: string }) {
  const p = useProject(), can = CHANGE.includes(why) && project !== undefined;
  return <p className="quiet">{T.cant} {say} {!can ? null : p?.owner ? <a href={`#/p/${project}/setup/ai`}>{T.canChange}</a> : T.ownerCan}</p>;
}
const Sent = ({ d, project }: { d: Look; project?: string }) => d.empty ? <><p>{d.letters ? T.letters(d.letters) : T.nothingSent}</p>{d.why && d.say ? <Reason project={project} why={d.why} say={d.say} /> : null}</> : <>{d.letters ? <p><Status kind="watch">{T.letters(d.letters)}</Status></p> : null}{d.heldBack + d.leftOut ? <p className="quiet">{T.leftOut(d.heldBack + d.leftOut)}</p> : null}<p className="quiet">{T.namesHonest}</p><h3>{T.facts}</h3>
  <ul>{(JSON.parse(d.data) as { facts: Fact1[] }).facts.map(f => <li key={f.id}>{f.wrote ?? f.what}{f.numbers?.length ? <ul>{f.numbers.map((n, i) => <li key={i}>{n.name}: {n.value ?? "–"}{n.unit === "%" ? "%" : n.unit ? ` ${n.unit}` : ""}</li>)}</ul> : null}</li>)}</ul>
  <details><summary>{T.exact}</summary><h3>{T.facts}</h3><pre className="ai-sent" tabIndex={0}>{d.data}</pre><h3>{T.rules}</h3><pre className="ai-sent" tabIndex={0}>{d.instruction}</pre></details></>;
const Asking = ({ on }: { on: boolean }) => (on ? <p role="status">{T.asking}</p> : null);

// ---------- The wizard and the overview, for the person this copy belongs to ----------
function CopyAi({ arg, link }: { arg: string[]; link: Link }) {
  const state = useAsk<CopyState>("ai.copy", {}, arg[0] === "app" && arg[1] ? 5 : 0);
  return <Shown from={state}>{s => arg[0] === "app" ? <AppWay s={s} id={arg[1]} link={link} again={state.again} /> : arg[0] ? <KeyWay s={s} way={arg[0]} id={arg[1]} link={link} again={state.again} /> : <Overview s={s} link={link} again={state.again} />}</Shown>;
}
function Have({ link }: { link: Link }) {
  const [way, setWay] = useState<keyof typeof T.ways | null>(null);
  return <Card title={T.have}><p className="quiet">{T.haveMore}</p><Choices name="way" legend={T.choose} value={way} set={setWay} options={(Object.entries(T.ways) as [keyof typeof T.ways, [string, string]][]).map(([value, [label, more]]) => ({ value, label, more }))} /><Moves><Button main disabled={!way} onClick={() => go(link(way!, ...(way === "pretend" ? ["pretend"] : [])))}>{T.next}</Button><Go to="#/copy">{T.later}</Go></Moves></Card>;
}
// Nothing is connected any more, and somewhere a switch is still on. An old yes is easy to forget.
function StillOn({ s, again }: { s: CopyState; again(): Promise<void> }) {
  const work = useDo(), { projects, others } = s.on, says = (x: Still["projects"][number]) => (["use", "names", "comments", "apps", "appNames", "appComments"] as const).filter(k => x[k]).map(k => T.stillWhat[k]).join(", ");
  if (!projects.length && !others) return <After work={work} />;
  return <Card title={T.still} cls="chosen"><p>{T.stillMore}</p><ul>{projects.map(x => <li key={x.project}><a href={`#/p/${x.project}/setup/ai`}>{x.name}</a>: {says(x)}</li>)}{others ? <li>{T.others(others)}</li> : null}</ul><After work={work} /><Moves><Sure ask={T.allOffAsk} yes={T.allOffYes} busy={work.busy} onYes={() => void work.run(async () => { await ask("ai.allOff", {}); await again(); return T.allOffDone; })}>{T.allOff}</Sure></Moves></Card>;
}
function Overview({ s, link, again }: { s: CopyState; link: Link; again(): Promise<void> }) {
  const work = useDo(), [most, setMost] = useState(String(s.most)), [each, setEach] = useState(String(s.apps.each)), run = (name: string, input: object) => void work.run(async () => { await ask(name, input); await again(); });
  if (!s.now && !s.apps.on) return <><StillOn s={s} again={again} /><Have link={link} /></>;
  return <>
    <Card title={T.inside}>{s.now ? <><p><Status kind="good">{T.insideAt(s.now.name, s.now.model)}</Status></p><p>{T.used(s.now.used, s.now.most)}</p><Moves><Go main to={link("try")}>{T.try}</Go><Go to={link("start")}>{T.change}</Go><Sure danger ask={T.disconnectAsk} yes={T.disconnectYes} busy={work.busy} onYes={() => run("ai.disconnect", { what: "ask" })}>{T.disconnect}</Sure></Moves></> : <><p><Status kind="none">{T.insideNone}</Status></p><Moves><Go to={link("start")}>{T.connectOne}</Go></Moves></>}</Card>
    <Card title={T.apps}>{s.apps.on ? <><p><Status kind="good">{T.appsOn}</Status></p>{s.apps.in.length ? <ul className="plain">{s.apps.in.map(x => <li className="block" key={`${x.app} ${x.account}`}><strong>{x.name ?? x.says}</strong>, {x.person}, {T.since(niceDate(dayHere(x.since)))}<br /><span className="quiet">{x.here ? `${T.itSays(x.says)} ${T.local}` : T.site(x.hosts.join(", "))}</span><Moves><Sure danger ask={T.cutAsk} yes={T.cutYes} busy={work.busy} onYes={() => run("ai.appsCut", { app: x.app, account: x.account })}>{T.cut}</Sure></Moves></li>)}</ul> : <p>{T.nobody}</p>}</> : <p><Status kind="none">{T.appsOff}</Status></p>}
      <Moves><Go main={!s.now} to={link("app")}>{T.addApp}</Go>{s.apps.on ? <Sure danger ask={T.closeAsk} yes={T.closeYes} busy={work.busy} onYes={() => run("ai.disconnect", { what: "apps" })}>{T.closeAll}</Sure> : null}</Moves>{s.apps.on ? <p className="quiet gap">{T.closeLine}</p> : null}</Card>
    {s.apps.waiting.length ? <Card title={T.strange}><p>{T.strangeMore}</p><ul className="plain">{s.apps.waiting.map(h => <li className="block" key={h}><Status kind="watch">{h}</Status><Moves><Sure ask={T.allowAsk(h)} yes={T.allowYes} busy={work.busy} onYes={() => run("ai.appsHost", { host: h, on: true })}>{T.allow}</Sure></Moves></li>)}</ul></Card> : null}
    {s.apps.allowed.length ? <Card title={T.allowed}><ul className="plain">{s.apps.allowed.map(h => <li className="block" key={h}>{h} <Button label={`${T.stop}: ${h}`} onClick={() => run("ai.appsHost", { host: h, on: false })}>{T.stop}</Button></li>)}</ul></Card> : null}
    <After work={work} />
    <Card title={T.limit}>{s.now ? <Field label={T.muchField} hint={T.muchHint} value={most} set={setMost} mode="numeric" /> : null}{s.apps.on ? <Field label={T.eachField} hint={T.eachHint} value={each} set={setEach} mode="numeric" /> : null}<Moves><Button busy={work.busy} onClick={() => void work.run(async () => { await ask("ai.limits", { ...(s.now ? { most: Number(most) } : {}), ...(s.apps.on ? { each: Number(each) } : {}) }); await again(); return T.limitSaved; })}>{W.common.save}</Button></Moves></Card></>;
}
type Stage = "connect" | "model" | "see" | "much";
function KeyWay({ s, way, id, link, again }: { s: CopyState; way: string; id: string | undefined; link: Link; again(): Promise<void> }) {
  const list = s.providers.filter(p => p.way === way), p = list.find(x => x.id === id), [given, setGiven] = useState({ key: "", address: "" }), [models, setModels] = useState<{ id: string; name: string }[]>([]), [model, setModel] = useState<string | null>(null), [typed, setTyped] = useState(""), [stage, setStage] = useState<Stage>("connect"), [most, setMost] = useState(String(s.most)), [pick, setPick] = useState<string | null>(null), [online, setOnline] = useState(false), work = useDo();
  // Another company starts from the beginning. What was typed for the one before doesn't come along.
  useEffect(() => { setStage("connect"); setModels([]); setModel(null); setTyped(""); setGiven({ key: "", address: p?.needs.find(n => n.id === "address")?.start ?? "" }); work.clear(); }, [id]);
  const move = (to: Stage) => { setStage(to); scrollTo(0, 0); };
  if (way === "try") return <Try s={s} link={link} again={again} />;
  if (!list.length) return <Have link={link} />;
  if (way === "own" && !s.ownServer && !online) return <Card title={T.ways.own[0]}><Say kind="watch">{T.notOwn}</Say><p>{T.notOwnWho}</p><p>{T.notOwnHosted}</p><Moves><Go main to={link("start")}>{T.back}</Go><Button onClick={() => setOnline(true)}>{T.notOwnGo}</Button></Moves></Card>;
  if (!p) return <Card title={T.which}><p className="quiet">{T.step(2, 7)}</p><Choices name="which" legend={T.choose} value={pick} set={setPick} options={list.map(x => ({ value: x.id, label: x.name, more: `${x.about} ${x.cost}` }))} /><Moves><Button main disabled={!pick} onClick={() => go(link(way, pick!))}>{T.next}</Button><Go to={link("start")}>{T.back}</Go></Moves></Card>;
  const input = { provider: p.id, ...Object.fromEntries(p.needs.map(n => [n.id, given[n.id]]).filter(([, v]) => v)) }, chosen = model === "" ? typed.trim() : model, simple = !p.needs.length, page = (n: number) => (simple ? T.step(n - 3, 4) : T.step(n, 7)), at = stage === "connect" && simple ? "see" : stage;
  if (at === "connect") return <><Card title={`${T.steps}: ${p.name}`}><p className="quiet">{page(3)}. {T.stepsMore}</p><Steps list={p.steps} />{p.example ? <div className="block"><p><strong>{T.begin}: {p.example.model}</strong></p><p>{p.example.needs}</p><p className="quiet"><a href={p.example.link} target="_blank" rel="noreferrer">{T.opens} {new URL(p.example.link).hostname} {T.newTab}</a>. {T.checked(niceDate(p.example.checked))}</p></div> : null}<p><strong>{T.cost}:</strong> {p.cost}</p></Card>
    <Card title={`${T.connect}: ${p.name}`}>{p.needs.map(n => <Field key={n.id} label={n.label} hint={`${n.hint}${/[.0-9]$/.test(n.hint) ? "" : "."}${n.needed ? "" : ` ${W.common.optional}`}`} value={given[n.id]} set={v => setGiven({ ...given, [n.id]: v })} type={n.id === "key" ? "password" : "text"} auto={n.id === "key" ? "new-password" : "off"} />)}{p.needs.some(n => n.id === "key" && n.needed) ? <p className="quiet">{T.keep}</p> : null}<After work={work} /><p className="quiet">{T.checkMore}</p><Moves><Button main busy={work.busy} disabled={p.needs.some(n => n.needed && !given[n.id].trim())} onClick={() => void work.run(async () => { const r = await ask<{ models: { id: string; name: string }[] }>("ai.models", input, LONG); setModels(r.models); setModel(r.models[0]?.id ?? ""); move("model"); })}>{T.check}</Button><Go to={link(way)}>{T.back}</Go></Moves></Card></>;
  if (at === "model") return <Card title={T.model}><p className="quiet">{page(4)}. {T.modelMore}</p>{models.length ? null : <Say kind="watch">{T.noModels}</Say>}<Choices name="model" legend={T.choose} value={model} set={setModel} options={[...models.slice(0, 12).map(m => ({ value: m.id, label: m.name })), { value: "", label: T.typed }]} />{model === "" ? <Field label={T.typedField} value={typed} set={setTyped} /> : null}<Moves><Button main disabled={!chosen} onClick={() => move("see")}>{T.next}</Button><Button onClick={() => move("connect")}>{T.back}</Button></Moves></Card>;
  if (at === "see") return <See step={page(5)} next={() => move("much")} back={simple ? <Go to={link("start")}>{T.back}</Go> : <Button onClick={() => move("model")}>{T.back}</Button>} />;
  return <Card title={T.much}><p className="quiet">{page(6)}</p><Field label={T.muchField} hint={T.muchHint} value={most} set={setMost} mode="numeric" />{p.way === "key" ? <p className="quiet">{T.muchMoney}</p> : null}<After work={work} /><Moves><Button main busy={work.busy} disabled={!(Number(most) >= 1)} onClick={() => void work.run(async () => { await ask("ai.connect", { ...input, model: simple ? p.id : chosen!, most: Number(most) }); setGiven({ key: "", address: "" }); await again(); go(link("try")); })}>{T.saveGo}</Button><Button onClick={() => move("see")}>{T.back}</Button></Moves></Card>;
}
function See({ step, next, back }: { step: string; next(): void; back: ReactNode }) {
  const [open, setOpen] = useState(false), example = useAsk<Look>("ai.example", open ? {} : null);
  return <Card title={T.see}><p className="quiet">{step}. {T.seeMore}</p><ul className="plain">{T.seeNever.map(x => <li key={x}><Status kind="good">{x}</Status></li>)}{T.seeOff.map(x => <li key={x}><Status kind="none">{x}</Status></li>)}</ul><p>{T.seeOwner}</p><Moves><Button on={open} onClick={() => setOpen(!open)}>{T.example}</Button></Moves>{open ? <div className="gap"><p className="quiet">{T.exampleMore}</p><Shown from={example}>{d => <Sent d={d} />}</Shown></div> : null}<div className="gap"><Moves><Button main onClick={next}>{T.next}</Button>{back}</Moves></div></Card>;
}
// Connected, and still nothing works until somebody allows it in a project. So that is the next step, with a link for each.
function NextStep({ more }: { more: string }) {
  const { me } = useMe(), own = (me?.projects ?? []).filter(p => p.owner);
  return <div className="say"><p><strong>{T.nextTitle}</strong></p>{own.length ? <><p>{more}</p><ul>{own.slice(0, 8).map(p => <li key={p.id}><a href={`#/p/${p.id}/setup/ai`}>{T.nextOpen(p.name)}</a></li>)}</ul></> : <p>{T.nextNone}</p>}</div>;
}
function Try({ s, link, again }: { s: CopyState; link: Link; again(): Promise<void> }) {
  const work = useDo(), [r, setR] = useState<{ works: boolean; answer?: Written; say?: string; fix?: string; said?: string | null } | null>(null);
  if (!s.now) return <Have link={link} />;
  return <Card title={T.try}><p className="quiet">{s.now.provider === "pretend" ? T.step(4, 4) : T.step(7, 7)}. {T.tryMore}</p><p>{T.insideAt(s.now.name, s.now.model)}</p><Asking on={work.busy} /><After work={work} />
    {r && !work.busy ? r.works ? <><Say>{T.works}</Say><Text a={{ ...r.answer!, by: { name: s.now.name, model: s.now.model, pretend: s.now.provider === "pretend" } }} /><NextStep more={T.nextInside} /></> : <div className="say bad" role="alert"><p><strong>✕ {T.fails}</strong></p><p><strong>{T.why}:</strong> {r.say}</p><p><strong>{T.fix}:</strong> {r.fix}</p>{r.said ? <p className="quiet">{T.theySaid} {r.said}</p> : null}</div> : null}
    <Moves>{r?.works ? <Go main to={link()}>{T.done}</Go> : null}<Button main={!r?.works} busy={work.busy} onClick={() => void work.run(async () => { setR(null); setR(await ask("ai.try", {}, LONG)); await again(); })}>{r ? T.tryAgain : T.tryGo}</Button>{r?.works ? null : <Go to={link("start")}>{T.change}</Go>}</Moves></Card>;
}
// Where each app lives, as the page with the question shows it.
const SITE: Record<string, string> = { claude: "claude.ai", chatgpt: "chatgpt.com", gemini: "oauth-redirect.googleusercontent.com" };
function AppWay({ s, id, link, again }: { s: CopyState; id: string | undefined; link: Link; again(): Promise<void> }) {
  const g = s.guides.find(x => x.id === id), [pick, setPick] = useState<string | null>(null), [read, setRead] = useState(false), [each, setEach] = useState(String(s.apps.each)), work = useDo(), [total] = useState(s.apps.on ? 3 : 4), [before] = useState(() => new Set(s.apps.in.map(x => `${x.app} ${x.since}`)));
  if (!g) return <Card title={T.which}><p className="quiet">{T.step(2, total)}</p><Choices name="app" legend={T.choose} value={pick} set={setPick} options={s.guides.map(x => ({ value: x.id, label: x.name, more: x.who }))} /><Moves><Button main disabled={!pick} onClick={() => go(link("app", pick!))}>{T.next}</Button><Go to={s.now || s.apps.on ? link() : link("start")}>{T.back}</Go></Moves></Card>;
  if (g.online && !s.apps.online) return <Card title={g.name}><Say kind="watch">{T.offline}</Say><Moves><Go main to={link("app")}>{T.back}</Go></Moves></Card>;
  if (!s.apps.on) return <Card title={T.before}><p className="quiet">{T.step(3, total)}</p><List items={T.beforeList} /><Tick on={read} set={setRead}>{T.understood}</Tick><Field label={T.eachField} hint={T.eachHint} value={each} set={setEach} mode="numeric" /><After work={work} /><Moves><Button main busy={work.busy} disabled={!read || !(Number(each) >= 1)} onClick={() => void work.run(async () => { await ask("ai.limits", { each: Number(each) }); await ask("ai.appsOn", { understood: true }); await again(); })}>{T.open}</Button><Go to={link("app")}>{T.back}</Go></Moves></Card>;
  const fresh = s.apps.in.filter(x => !before.has(`${x.app} ${x.since}`)), command = g.address === "command", text = command ? `claude mcp add --transport http pact ${s.apps.address}` : s.apps.address;
  return <><Card title={command ? T.command : T.address}><p className="quiet">{T.step(total, total)}</p><p className="key">{text}</p><Moves><Copy text={text}>{command ? T.copyCommand : T.copyAddress}</Copy></Moves></Card>
    <Card title={`${T.steps}: ${g.name}`}><p><strong>{T.who}:</strong> {g.who}</p><Steps list={g.steps} /></Card>
    <Card title={T.connect}>{fresh.length ? <>{fresh.map(x => <Say key={`${x.app} ${x.account}`}>{T.arrived(`${x.name ?? x.says}, ${x.person}`)}</Say>)}<NextStep more={T.nextApps} /></> : <p role="status">{T.waiting}</p>}<p className="quiet">{T.otherName(g.address === "command" ? T.ownComputer : SITE[g.id] ? T.belongs(SITE[g.id]!) : T.otherSite)}</p><Moves><Go main={fresh.length > 0} to={link()}>{T.done}</Go><Go to={link("app")}>{T.back}</Go></Moves></Card></>;
}

// ---------- One person: the question an AI app asks ----------
function AppAsks({ me, arg }: { me: Me; arg: string[] }) {
  const [kind, said] = arg;
  useEffect(() => { if (kind === "start" && said) location.replace(`/ai/authorize?${said}`); }, [kind, said]);
  return kind === "start" ? <p role="status">{W.common.working}</p> : kind === "ask" && said ? <Question me={me} question={said} /> : kind === "wrong" ? <Card title={T.wrongTitle}><p>{T.wrong}</p></Card> : <Mine />;
}
async function answerApp(question: string, yes: boolean, code: string): Promise<string | null> {
  const r = await fetch("/ai/answer", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, yes, code }) }).catch(() => null), body = await r?.json().catch(() => null);
  if (!r) throw new Trouble(0, W.errors.noConnection);
  if (!r.ok || (typeof body?.go !== "string" && body?.go !== null)) throw new Trouble(r.status, body?.error ?? W.errors.unknown);
  return body.go;
}
function Question({ me, question }: { me: Me; question: string }) {
  const app = useAsk<Who & { ok: boolean; open: number }>("ai.appAsks", { question }), [code, setCode] = useState(""), [left, setLeft] = useState<string | null>(null), work = useDo(), typed = code.replace(/\s/g, "");
  const say = (yes: boolean) => void work.run(async () => { const to = await answerApp(question, yes, typed); if (to === null) return setLeft(T.stayed); setLeft(T.moving); location.assign(to); }), no = <Button busy={work.busy} onClick={() => say(false)}>{T.no}</Button>;
  if (left) return <Say>{left}</Say>;
  return <Shown from={app}>{a => <Card title={T.asksTitle}>
    {a.name ? <p><Status kind="good">{T.asks.known(a.name, a.hosts.join(", "))}</Status></p> : a.here ? <><p>{T.asks.here} {T.itSays(a.says)}</p><p><Status kind="watch">{T.asks.hereWarn}</Status></p><p className="quiet">{T.asks.hereName}</p></> : <><p><Status kind="watch">{T.asks.strange(a.hosts.join(", "))}</Status></p><p>{T.itSays(a.says)} {T.asks.strangeWarn}</p></>}
    {!a.ok ? <><p>{T.asks.strangeStop}</p><After work={work} /><Moves><Button main busy={work.busy} onClick={() => say(false)}>{T.no}</Button></Moves></>
      : !me.twoStep ? <><Say kind="watch">{T.noTwo}</Say><After work={work} /><Moves><Go main to="#/account">{T.noTwoGo}</Go>{no}</Moves></>
      : <form onSubmit={e => { e.preventDefault(); say(true); }}><h3>{T.mayTitle}</h3><List items={T.may} />{a.open ? null : <Say kind="watch">{T.noneOpen}</Say>}<Field label={T.code} hint={T.codeHint} value={code} set={setCode} mode="numeric" auto="one-time-code" /><After work={work} /><Moves><Button main submit busy={work.busy} disabled={typed.length < 6}>{T.yes}</Button>{no}</Moves></form>}</Card>}</Shown>;
}
function Mine() {
  const mine = useAsk<{ apps: (Who & { since: string })[] }>("ai.mine", {}), work = useDo(), { me } = useMe();
  return <Card title={T.mine}><Shown from={mine}>{d => d.apps.length ? <ul className="plain">{d.apps.map(x => <li className="block" key={x.app}><strong>{x.name ?? x.says}</strong>, {T.since(niceDate(dayHere(x.since)))}<br /><span className="quiet">{x.here ? T.asks.here : T.site(x.hosts.join(", "))}</span><Moves><Sure danger ask={T.cutAsk} yes={T.cutYes} busy={work.busy} onYes={() => void work.run(async () => { await ask("ai.mineCut", { app: x.app }); await mine.again(); })}>{T.mineCut}</Sure></Moves></li>)}</ul> : <p>{T.mineNone}</p>}</Shown><After work={work} />{me?.keeper ? <Moves><Go to="#/copy/ai">{T.cardGo}</Go></Moves> : null}</Card>;
}

// ---------- One project ----------
interface Allow { use: boolean; names: boolean; comments: boolean; again: boolean; turn: number; apps: boolean; appNames: boolean; appComments: boolean; appAgain: boolean; appTurn: number; connected: { name: string; pretend: boolean } | null; appsOn: boolean }
function ProjectAi(props: PageProps) {
  const now = useAsk<Allow>("ai.project", { project: props.p.id });
  return <Shown from={now}>{d => props.arg[0] === "themes" ? <Themes {...props} d={d} /> : props.arg[0] === "match" ? <Match {...props} /> : <Allowing {...props} d={d} again={now.again} />}</Shown>;
}
function Allowing({ p, link, d, again }: PageProps & { d: Allow; again(): Promise<void> }) {
  const [a, set] = useState({ use: d.use, names: d.names, comments: d.comments, apps: d.apps, appNames: d.appNames, appComments: d.appComments }), work = useDo(), more = (label: string, small: string) => <>{label}<small>{small}</small></>, tick = (k: keyof typeof a, label: string, small: string) => <Tick on={a[k]} set={on => set({ ...a, [k]: on })}>{more(label, small)}</Tick>, person = p.kit.comparison ? <p><Status kind="watch">{T.mostPerson}</Status></p> : null;
  return <><Card title={T.mayInside}><p>{d.connected ? <Status kind="good">{T.isConnected(d.connected.name)}</Status> : T.notConnected}</p>{d.connected?.pretend ? <p className="quiet">{T.pretend}</p> : null}{d.again ? <Say kind="watch">{T.again}</Say> : null}{tick("use", T.useTick, T.useMore)}{a.use && !a.names ? person : null}{tick("names", T.namesTick, T.namesMore)}{tick("comments", T.commentsTick, `${T.commentsMore} ${T.namesHonest}`)}</Card>
    <Card title={T.mayApps}>{d.appAgain ? <Say kind="watch">{T.appAgain}</Say> : null}{tick("apps", T.appsTick, `${T.appsMore}${d.appsOn ? "" : ` ${T.appsClosed}`}`)}{a.apps && !a.appNames ? person : null}{tick("appNames", T.appNamesTick, T.appNamesMore)}{tick("appComments", T.appCommentsTick, `${T.appCommentsMore} ${T.namesHonest}`)}</Card>
    <Card><p><Status kind="good">{T.always}</Status></p><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { await ask("ai.allow", { project: p.id, ...a, turn: d.turn, appTurn: d.appTurn }); cans.clear(); await again(); return T.savedAllow; })}>{W.common.save}</Button></Moves></Card>
    {d.use && d.connected ? <Card title={T.more}><Moves><Go to={link("setup/ai", "themes")}>{T.themesGo}</Go><Go to={link("setup/ai", "match")}>{T.matchGo}</Go></Moves></Card> : null}</>;
}
function Themes({ p, arg, link, d }: PageProps & { d: Allow }) {
  const { rounds, list, at } = useRound(p, arg.slice(1), r => r.released !== null && !r.stopped), work = useDo(), [r, setR] = useState<Written | null>(null), [keep, setKeep] = useState<number[]>([]), said = useAsk<{ id: string; text: string }[]>("comments.read", r && at ? { collection: at.id } : null), back = <Go to={link("setup/ai")}>{T.back}</Go>;
  if (!d.comments) return <Card title={T.themes}><p>{T.needComments}</p><Moves>{back}</Moves></Card>;
  return <Shown from={rounds}>{() => at ? <Card title={T.themes}><p>{T.themesMore}</p><PickRound list={list} at={at} to={v => link("setup/ai", "themes", v)} /><Asking on={work.busy} /><After work={work} />
    {r ? <><By a={r} />{r.letters ? <p><Status kind="watch">{T.letters(r.letters)}</Status></p> : null}{r.parts.length ? <p>{T.saveMore}</p> : <p>{T.themesNone}</p>}{r.held ? <p className="quiet">{T.themesHeld}</p> : null}{r.parts.map((x, n) => <section className="block" key={n}><h3>{x.text}</h3><p>{x.more}</p><Flags list={x.flags} /><details><summary>{T.comments(x.from.length)}</summary><ul>{x.from.map(id => <li key={id}>{said.data?.find(c => c.id === id)?.text}</li>)}</ul></details><Tick on={keep.includes(n)} set={v => setKeep(v ? [...keep, n] : keep.filter(k => k !== n))}>{x.flags.length ? T.keepMarked : T.keepTheme}</Tick></section>)}</> : null}
    <Moves>{r?.parts.length ? <Button main busy={work.busy} disabled={!keep.length} onClick={() => void work.run(async () => { await ask("themes.save", { collection: at.id, themes: keep.map(n => ({ label: r.parts[n]!.text, comments: r.parts[n]!.from })) }); setR(null); setKeep([]); return T.themesSaved; })}>{T.saveThemes}</Button> : null}<Button main={!r?.parts.length} busy={work.busy} onClick={() => void work.run(async () => { setR(null); setKeep([]); setR(await ask("ai.ask", { project: p.id, use: "themes", collection: at.id }, LONG)); })}>{r ? T.tryAgain : T.themesAsk}</Button>{back}</Moves></Card> : <Empty><p>{T.noRound}</p>{back}</Empty>}</Shown>;
}
function Match({ p, link }: PageProps) {
  const [text, setText] = useState(""), work = useDo(), [r, setR] = useState<Written | null>(null);
  return <Card title={T.match}><p>{T.matchMore}</p><Field label={T.matchField} value={text} set={setText} long rows={8} /><Asking on={work.busy} /><After work={work} />
    {r ? <><By a={r} />{r.parts.length ? <ul className="plain">{r.parts.map((x, n) => <li className="block" key={n}><strong>{T.matchTheirs}:</strong> {x.text}<br /><strong>{T.matchOurs}:</strong> {x.more}<br /><Status kind={x.sure ? "good" : "watch"}>{x.sure ? T.matchSure : T.matchMaybe}</Status></li>)}</ul> : <p>{T.matchNone}</p>}<p className="quiet">{T.matchUse}</p></> : null}
    <Moves><Button main busy={work.busy} disabled={!text.trim()} onClick={() => void work.run(async () => { setR(null); setR(await ask("ai.ask", { project: p.id, use: "map", columns: text.split("\n").map(x => x.trim()).filter(Boolean) }, LONG)); })}>{T.matchAsk}</Button><Go to={link("setup/ai")}>{T.back}</Go></Moves></Card>;
}

// ---------- Pieces on other pages ----------
// No AI here, or not allowed: the page is as if this part didn't exist.
const useReady = (project: string) => { const now = useAsk<Allow>("ai.project", { project }); return now.data?.use === true && now.data.connected !== null; };
// One question for all findings of a round, and not one for each card.
const cans = new Map<string, { at: number; said: Promise<Record<string, { why: string; say: string }>> }>();
const cantOf = (project: string, collection: string) => { const key = `${project} ${collection}`, had = cans.get(key); if (had && Date.now() - had.at < 5000) return had.said; const said = ask<{ not: Record<string, { why: string; say: string }> }>("ai.can", { project, collection }).then(r => r.not, (): Record<string, { why: string; say: string }> => ({})); cans.set(key, { at: Date.now(), said }); return said; };
function AtFinding({ project, finding }: { project: string; finding: { id: string; collection?: string | null } }) {
  const ready = useReady(project), work = useDo(), [help, setHelp] = useState(false), [r, setR] = useState<Written | null>(null), [open, setOpen] = useState(false), [cant, setCant] = useState<{ why: string; say: string } | null | undefined>(undefined), checked = useChecked(r), about = { project, finding: finding.id, ...(finding.collection ? { collection: finding.collection } : {}) }, look = useAsk<Look>("ai.look", ready && open ? { ...about, use: "explain" } : null);
  useEffect(() => { let here = true; if (ready) void (finding.collection ? cantOf(project, finding.collection) : Promise.resolve({} as Record<string, { why: string; say: string }>)).then(not => { if (here) setCant(not[finding.id] ?? null); }); return () => { here = false; }; }, [ready, project, finding.id, finding.collection]);
  if (!ready || cant === undefined) return null;
  if (cant) return <div className="ai-at"><Reason project={project} {...cant} /></div>;
  const write = (use: string) => void work.run(async () => { setR(null); setR(await ask("ai.ask", { ...about, use }, LONG)); }), first = r?.parts[0];
  if (!help) return <div className="ai-at"><Moves><Button onClick={() => setHelp(true)}>{T.help}</Button></Moves></div>;
  return <div className="ai-at"><p className="quiet">{T.helpMore}</p><Moves><Button busy={work.busy} onClick={() => write("explain")}>{T.explain}</Button><Button busy={work.busy} onClick={() => write("ask")}>{T.ask}</Button><Button busy={work.busy} onClick={() => write("step")}>{T.draft}</Button><Button on={open} onClick={() => setOpen(!open)}>{T.sent}</Button><Button onClick={() => { setHelp(false); setR(null); setOpen(false); }}>{W.common.close}</Button></Moves><Asking on={work.busy} /><After work={work} />
    {open ? <Shown from={look}>{d => <Sent d={d} project={project} />}</Shown> : null}
    {r ? <Text a={r} checked={checked}>{checked.ready && r.use === "step" && first ? <ToPlan project={project} finding={finding.id} collection={finding.collection ?? null} draft={first.text} /> : null}<Moves>{checked.ready ? <Copy text={r.parts.map(x => x.text).join("\n")}>{T.copyText}</Copy> : null}{checked.ready && r.use === "step" && first ? <Slot name="draft.actions" about={{ project, finding, draft: { text: first.text, why: first.more } }} /> : null}<Button onClick={() => setR(null)}>{T.hide}</Button></Moves></Text> : null}</div>;
}
// Puts the draft in the plan, with a person and a date, or with "later" for each. The part for plans is asked by the names of its actions. When it isn't there, or says no, this isn't there either.
interface Plans { start: boolean; plans: { id: string; name: string; collection: string | null }[] }
interface PlanPage { plan: { round: string | null }; people: { id: string; name: string }[]; me?: string; today: string }
const LATER = "later:", zoneHere = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
function ToPlan({ project, finding, collection, draft }: { project: string; finding: string; collection: string | null; draft: string }) {
  const list = useAsk<Plans>("plan.list", { project }), l = list.data, [zone] = useState(zoneHere), work = useDo(), [text, setText] = useState(draft), [once] = useState(() => [crypto.randomUUID(), crypto.randomUUID()] as const), [done, setDone] = useState<{ id: string; name: string } | null>(null), [who, setWho] = useState(""), [when, setWhen] = useState<"date" | "later" | null>(null), [day, setDay] = useState("");
  // A plan about this round comes first. Then the one for everybody. Without a plan, the empty form also says if this person may start one.
  const at = l?.plans?.find(x => x.collection === collection && collection !== null) ?? l?.plans?.find(x => x.collection === null), page = useAsk<PlanPage>(at ? "plan.read" : "plan.blank", !l ? null : at ? { project, plan: at.id } : { project, zone, ...(collection ? { collection } : {}) }), d = page.data;
  useEffect(() => setText(draft), [draft]);
  if (done) return <><Say>{T.added(done.name)}</Say><Moves><Go to={`#/p/${project}/act/plan/${done.id}`}>{T.openPlan}</Go></Moves></>;
  if (!l || !d) return null;
  const name = d.plan.round ? T.planFor(d.plan.round) : T.planName, people = [...d.people].sort((a, b) => Number(b.id === d.me) - Number(a.id === d.me)), ready = Boolean(text.trim() && who && (when === "later" || (when === "date" && day)));
  const add = () => void work.run(async () => {
    const plan = at ?? { id: (await ask<{ plan: string }>("plan.start", { project, name, zone, day: d.today, once: once[0], ...(collection ? { collection } : {}) })).plan, name };
    await ask("plan.add", { project, plan: plan.id, tasks: [{ text: text.trim(), status: "open", order: 0, origin: { from: "ai" }, findings: [finding], ...(who === LATER ? {} : { owner: { person: who } }), ...(when === "date" ? { when: { day } } : {}) }], once: once[1] }); setDone(plan);
  });
  return <><Field label={T.addStep} value={text} set={setText} long rows={3} /><Pick label={T.stepWho} value={who} set={setWho} options={[["", T.stepChoose], ...people.map(x => [x.id, x.id === d.me ? T.stepMe(x.name) : x.name] as const), [LATER, T.stepLater]]} />
    <Choices name={`when-${finding}`} legend={T.stepWhen} value={when} set={setWhen} options={[{ value: "date", label: T.stepOn }, { value: "later", label: T.stepLater }]} />{when === "date" ? <Field label={T.stepDate} type="date" value={day} set={setDay} /> : null}
    {at ? null : <p className="quiet">{T.addNewMore(name)}</p>}<After work={work} /><Moves><Button main busy={work.busy} disabled={!ready} onClick={add}>{at ? T.addPlan : T.addNew}</Button></Moves></>;
}
// In a plan that starts from a finding. The plan itself checks the source of the advice, and says no in its own words when there is none.
function InPlan({ project, finding, add }: { project: string; plan: string; finding: string | null; add(tasks: object[]): Promise<void> }) {
  const ready = useReady(project), work = useDo(), [r, setR] = useState<Written | null>(null), [text, setText] = useState(""), checked = useChecked(r);
  if (!ready) return null;
  if (!finding) return <Card title={T.planTitle}><p className="quiet">{T.planNone}</p></Card>;
  return <Card title={T.planTitle}><p>{T.planMore}</p><Asking on={work.busy && !r} />{r ? <Text a={r} checked={checked} /> : null}{checked.ready ? <Field label={T.planField} value={text} set={setText} long rows={4} /> : null}<After work={work} />
    <Moves>{checked.ready ? <Button main busy={work.busy} disabled={!text.trim()} onClick={() => void work.run(async () => { await add([{ text: text.trim(), status: "open", order: 0, origin: { from: "ai" }, findings: [finding] }]); })}>{T.planAdd}</Button> : null}<Button busy={work.busy} onClick={() => void work.run(async () => { setR(null); const w = await ask<Written>("ai.ask", { project, finding, use: "step" }, LONG); setR(w); setText(w.parts[0]?.text ?? ""); })}>{r ? T.tryAgain : T.draft}</Button></Moves></Card>;
}
// One quiet line on Home, where it says that everything works without AI.
const HomeLine = () => { const { me } = useMe(); return me?.keeper ? <p className="quiet">{T.homeLine} <a href="#/copy/ai">{T.cardGo}</a></p> : null; };
const OwnerCard = () => { const { me } = useMe(); return me?.keeper ? <Card title={T.card}><p>{T.cardMore}</p><Moves><Go to="#/copy/ai">{T.cardGo}</Go></Moves></Card> : null; };

export default {
  pages: [{ id: "setup/ai", order: 90, open: p => p.owner, next: () => null, show: x => <ProjectAi {...x} /> }],
  copyPages: [{ id: "ai", order: 10, open: me => me.keeper, brief: arg => arg.length > 0 && arg[0] !== "start", show: x => <CopyAi {...x} /> }, { id: "ai-app", order: 20, open: () => true, brief: arg => arg.length > 0, show: x => <AppAsks me={x.me} arg={x.arg} /> }],
  slots: { "home.always": HomeLine, "setup.copy": OwnerCard, "finding.actions": AtFinding, "plan.add": InPlan, "account.more": Mine },
  words: { pages },
} satisfies PartApp;

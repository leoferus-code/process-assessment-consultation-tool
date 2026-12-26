// The frame around every page: the menu, the open project, help, and the next step.
import { Component, StrictMode, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ask, useAsk } from "./api.ts";
import { handOver } from "../../engine/src/index.ts";
import type { BrokenPart } from "../../engine/src/load.ts";
import { Card, Go, go, Head, Moves, Oops, Pick, Session, Shown, Status, Waiting } from "./pieces.tsx";
import type { Me } from "./pieces.tsx";
import { nextPage, openPages, PAGES, STEPS } from "./pages.tsx";
import { Here, Net, openParts, partCopyPages, PARTS, Slot } from "./part.tsx";
import type { Project } from "./pages.tsx";
import { AccountPage, First, Join, SignIn, TwoSteps } from "./screens/enter.tsx";
import { ArrivePage, LinkPage, PassPage } from "./screens/form.tsx";
import { NewProject } from "./screens/build.tsx";
import { Home, ProjectHome } from "./screens/home.tsx";
import { W } from "./words.ts";
import "./screens/index.ts";

const read = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch { return x; } });
function useRoute() {
  const [route, set] = useState(read);
  useEffect(() => { const on = () => { if (location.hash !== "#main") set(read()); }; addEventListener("hashchange", on); return () => removeEventListener("hashchange", on); }, []);
  return route;
}

class Safety extends Component<{ children: ReactNode; at: string }, { broke: boolean }> {
  override state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  override componentDidCatch(e: unknown) { console.error(e); }
  override componentDidUpdate(before: { at: string }) { if (before.at !== this.props.at && this.state.broke) this.setState({ broke: false }); }
  override render() { return this.state.broke ? <Card title={W.errors.crash}><Moves><button type="button" className="button main" onClick={() => location.reload()}>{W.errors.reload}</button></Moves></Card> : this.props.children; }
}

function Help({ id, brief }: { id: string; brief?: boolean }) {
  const h = W.pages[id];
  if (h && brief) return <details className="help"><summary><span className="more">{W.help.short}</span></summary><p><strong>{W.help.purpose}</strong> {h.what}<br /><strong>{W.help.todo}</strong> {h.do}</p><dl>{h.words.map(([w, m]) => <div key={w}><dt>{w}</dt><dd>{m}</dd></div>)}</dl></details>;
  return h ? <details className="help"><summary><span><strong>{W.help.purpose}</strong> {h.what}<span className="todo"><br /><strong>{W.help.todo}</strong> {h.do}</span></span>{h.words.length ? <span className="more">{W.help.meanings}</span> : null}</summary>{h.words.length ? <dl>{h.words.map(([w, m]) => <div key={w}><dt>{w}</dt><dd>{m}</dd></div>)}</dl> : null}</details> : null;
}

function ProjectPages({ p, route, again }: { p: Project; route: string[]; again(): Promise<void> }) {
  const [step, view, ...arg] = route, open = openPages(p);
  if (!step) return <ProjectHome p={p} />;
  const inside = open.filter(x => x.id.startsWith(`${step}/`)), page = view ? inside.find(x => x.id === `${step}/${view}`) : inside[0];
  if (!page) return <><Head title={W.notHere.title} lead={W.notHere.lead} /><Moves><Go to={`#/p/${p.id}`}>{W.notHere.home}</Go></Moves></>;
  const next = nextPage(page.id, open, p, arg), words = next && W.pages[next.id], s = W.steps[step]!, link = (to: string, ...more: string[]) => `#/p/${p.id}/${to}${more.map(m => `/${encodeURIComponent(m)}`).join("")}`;
  return <><Head title={s.title} lead={s.line} over={p.name} />
    {inside.length > 1 ? <div className="tabs" role="navigation" aria-label={W.menu.pages(s.title)}>{inside.map(x => <a key={x.id} href={`#/p/${p.id}/${x.id}`} aria-current={x === page ? "page" : undefined}>{W.pages[x.id]?.tab ?? x.id}</a>)}</div> : null}
    <Help id={page.id} />{page.show({ p, arg, again, link })}
    {next && words && next.id !== page.id ? <section className="card next"><h2>{W.help.finished}</h2><p>{words.next?.[1] ?? words.what}</p><p className="moves"><Go main to={`#/p/${p.id}/${next.id}`}>{W.help.next} {words.next?.[0] ?? words.tab}</Go></p></section> : null}</>;
}

// The whole copy: its parts, and what the parts add for the person it belongs to. #/copy/<page> is one page of a part.
function CopyPages({ me, route }: { me: Me; route: string[] }) {
  const [id, ...arg] = route, about = useAsk<{ engine: string; parts?: { id: string; name: string }[]; broken?: BrokenPart[] }>("copy.about", {}), page = id ? partCopyPages(me).find(x => x.id === id) : null, words = W.pages[`copy/${id}`], C = W.copy;
  const brief = page?.brief?.(arg) === true;
  if (page && words) return <><Head title={words.tab} {...(brief ? {} : { lead: words.what })} />{brief ? null : <Help id={`copy/${id}`} />}<Net part={page.part} at={route.join("/")}>{page.show({ me: handOver(me), arg, link: (...more) => `#/copy/${[page.id, ...more].map(encodeURIComponent).join("/")}` })}</Net>{brief ? <Help id={`copy/${id}`} brief /> : null}</>;
  if (id || !me.keeper) return <NotHere />;
  const broken = [...(about.data?.broken ?? []), ...PARTS.broken.filter(b => !about.data?.broken?.some(x => x.id === b.id))], fine = (about.data?.parts ?? []).filter(x => !broken.some(b => b.id === x.id));
  return <><Head title={C.title} lead={C.lead} /><Slot name="setup.copy" about={{}} /><Shown from={about}>{() => <Card title={C.parts}><p className="quiet">{C.partsMore}</p>{broken.length ? <ul className="plain">{broken.map(b => <li className="block" key={b.id}><Status kind="watch">{b.name ?? b.id}: {C.broken}</Status><br /><span className="quiet">{b.why}</span></li>)}</ul> : null}<ul className="plain">{fine.map(x => <li key={x.id}><Status kind="good">{x.name}</Status></li>)}</ul></Card>}</Shown></>;
}
const NotHere = () => <><Head title={W.notHere.title} lead={W.notHere.lead} /><Moves><Go to="#/">{W.notHere.home}</Go></Moves></>;

function App() {
  const route = useRoute(), [me, setMe] = useState<Me | null | undefined>(undefined), [claimed, setClaimed] = useState(true), [trouble, setTrouble] = useState<import("./api.ts").Trouble | null>(null), main = useRef<HTMLElement>(null), at = route.join("/"), first = useRef(true);
  const reload = useCallback(async () => {
    setTrouble(null);
    try { setMe(await ask<Me>("me")); }
    catch (e) { const t = (await import("./api.ts")).troubleOf(e); if (t.status === 401) { try { setClaimed((await ask("copy.state")).claimed); } catch { setClaimed(true); } setMe(null); } else { setTrouble(t); setMe(m => m); } }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  // A new page starts at the top, with its heading read out. The first one is left alone.
  useEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, 0); main.current?.querySelector("h1")?.focus({ preventScroll: true }); }, [at]);

  const inProject = route[0] === "p" && route[1] ? route[1] : null, project = useAsk<Project>("project.read", me && inProject ? { project: inProject } : null), p = inProject && project.data?.id === inProject ? project.data : null;
  const open = p ? openPages(p) : [], menu = p && !p.needsTwoStep ? STEPS.filter(s => open.some(x => x.id.startsWith(`${s}/`))) : [];
  let body: ReactNode;
  // Someone answering never needs an account, so these pages come first and show no menu.
  const answering = ["f", "me", "m"].includes(route[0] ?? "") && route[1] ? route[1] : null;
  if (answering) body = route[0] === "f" ? <LinkPage key={at} link={answering} /> : route[0] === "me" ? <PassPage key={at} link={answering} /> : <ArrivePage key={at} move={answering} from={route.slice(2)} />;
  else if (trouble && me === undefined) body = <Oops trouble={trouble} retry={() => void reload()} />;
  else if (route[0] === "join" && route[1]) body = me === undefined ? <Waiting /> : <Join code={route[1]} />;
  else if (me === undefined) body = <Waiting />;
  else if (!me) body = claimed ? <SignIn /> : <First />;
  else if (me.keeper && !me.twoStep) body = <TwoSteps />;
  else if (!route.length) body = <Home />;
  else if (route[0] === "new" && me.keeper) body = <NewProject />;
  else if (route[0] === "account") body = <AccountPage />;
  else if (inProject) body = project.trouble ? <><Head title={W.notHere.title} lead={W.notHere.lead} /><Oops trouble={project.trouble.status === 404 ? null : project.trouble} retry={project.again} /><Moves><Go to="#/">{W.notHere.home}</Go></Moves></> : p ? p.needsTwoStep ? <TwoSteps done={() => void project.again()} /> : <Here.Provider value={p}><ProjectPages p={p} route={route.slice(2)} again={project.again} /></Here.Provider> : <Waiting />;
  else if (route[0] === "copy") body = <CopyPages me={me} route={route.slice(1)} />;
  else body = <NotHere />;

  return <Session.Provider value={{ me: me ?? null, reload }}><a className="skip" href="#main" onClick={e => { e.preventDefault(); main.current?.querySelector("h1")?.focus(); }}>{W.common.skip}</a>
    <nav aria-label={W.menu.label}><span className="logo"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" /></svg>PACT</span>
      {me && !answering ? <span id="menu"><a href="#/" aria-current={!route.length ? "page" : undefined}>{W.menu.home}</a>{menu.map(s => <a key={s} href={`#/p/${p!.id}/${s}`} aria-current={route[2] === s ? "page" : undefined}>{W.steps[s]!.title}</a>)}<a href="#/account" aria-current={route[0] === "account" ? "page" : undefined}>{W.menu.account}</a></span> : null}</nav>
    {me && p && !answering ? <Bar me={me} p={p} step={route[2]} /> : null}
    <main id="main" ref={main}><Safety at={at}>{body}</Safety></main></Session.Provider>;
}
function Bar({ me, p, step }: { me: Me; p: Project; step: string | undefined }) {
  return <div className="bar" role="region" aria-label={W.menu.project}>{p.example ? <span className="madeup">! {W.menu.madeUp}</span> : null}{me.projects.length > 1 ? <div className="who"><Pick label={W.menu.project} value={p.id} set={id => go(`#/p/${id}${step ? `/${step}` : ""}`)} options={me.projects.map(x => [x.id, x.name] as const)} /></div> : null}</div>;
}

// The parts start first. That takes a moment, and one that hangs is left out after a few seconds.
void openParts(undefined, undefined, PAGES.map(x => x.id)).finally(() => createRoot(document.getElementById("app")!).render(<StrictMode><App /></StrictMode>));

// Getting in: the first account, signing in, two steps, and accepting an invitation.
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ask, Trouble, useAsk, useDo } from "../api.ts";
import { After, Button, Card, Copy, Field, go, Go, Head, Moves, Oops, PictureCode, saveFile, Shown, useMe } from "../pieces.tsx";
import { Slot } from "../part.tsx";
import { W } from "../words.ts";

const E = W.enter;
// The password typed a moment ago, so turning on two steps doesn't ask for it twice. It never leaves this page's memory.
let justTyped = "";
const stop = (work: () => void) => (e: FormEvent) => { e.preventDefault(); work(); };

async function enter(email: string, password: string): Promise<"in" | "code"> {
  try { const r = await ask("auth/sign-in/email", { email: email.trim(), password }); justTyped = password; return r?.twoFactorRedirect ? "code" : "in"; }
  catch (e) { if (e instanceof Trouble && [400, 401, 403].includes(e.status)) throw new Trouble(401, W.errors.wrongSignIn); throw e; }
}

export function SignIn() {
  const { reload } = useMe(), work = useDo(), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [code, setCode] = useState(false);
  if (code) return <Code />;
  return <div className="narrow"><Head title={E.signIn} lead={E.signInLead} />
    <form className="card chosen" onSubmit={stop(() => void work.run(async () => { if ((await enter(email, password)) === "code") setCode(true); else await reload(); }))}>
      <Field label={W.common.email} type="email" auto="username" value={email} set={setEmail} required /><Field label={W.common.password} type="password" auto="current-password" value={password} set={setPassword} required />
      <After work={work} /><Moves><Button main submit busy={work.busy}>{E.go}</Button></Moves></form>
    <p className="quiet">{E.answering}</p><p className="quiet">{E.noAccount}</p></div>;
}
function Code() {
  const { reload } = useMe(), work = useDo(), [code, setCode] = useState(""), [saved, setSaved] = useState(false);
  return <div className="narrow"><Head title={E.code} lead={saved ? E.saveLead : E.codeLead} />
    <form className="card chosen" onSubmit={stop(() => void work.run(async () => { try { await ask(saved ? "auth/two-factor/verify-backup-code" : "auth/two-factor/verify-totp", { code: saved ? code.trim() : code.replace(/\D/g, "") }); } catch (e) { if (e instanceof Trouble && e.status >= 400 && e.status !== 429) throw new Trouble(401, W.errors.wrongCode); throw e; } await reload(); }))}>
      <Field label={saved ? E.saveCode : E.codeField} value={code} set={setCode} auto="one-time-code" {...(saved ? {} : { mode: "numeric" as const })} required /><After work={work} />
      <Moves><Button main submit busy={work.busy}>{E.check}</Button><Button plain onClick={() => { setSaved(!saved); setCode(""); work.clear(); }}>{saved ? E.usePhone : E.lostPhone}</Button></Moves></form></div>;
}

export function First() {
  const { reload } = useMe(), work = useDo(), [f, setF] = useState({ setupKey: "", name: "", email: "", password: "" }), set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return <div className="narrow"><Head title={E.first} lead={E.firstLead} />
    <form className="card chosen" onSubmit={stop(() => void work.run(async () => { try { await ask("copy.claim", f); } catch (e) { if (e instanceof Trouble && e.status === 404) throw new Trouble(404, E.wrongKey); throw e; } await enter(f.email, f.password); await reload(); }))}>
      <Field label={E.setupKey} hint={E.setupHint} value={f.setupKey} set={set("setupKey")} required /><Field label={E.yourName} auto="name" value={f.name} set={set("name")} required /><Field label={W.common.email} type="email" auto="username" value={f.email} set={set("email")} required />
      <Field label={E.choose} hint={E.chooseHint} type="password" auto="new-password" value={f.password} set={set("password")} required /><After work={work} /><Moves><Button main submit busy={work.busy}>{E.make}</Button></Moves></form></div>;
}

// Shown before anything else to people who can see or change things about others.
export function TwoSteps({ done }: { done?: () => void }) {
  const { reload } = useMe(), work = useDo(), [password, setPassword] = useState(justTyped), [ready, setReady] = useState<{ totpURI: string; backupCodes: string[] } | null>(null), [code, setCode] = useState(""), [on, setOn] = useState(false);
  const begin = () => work.run(async () => { try { setReady(await ask("auth/two-factor/enable", { password })); } catch (e) { if (e instanceof Trouble && [400, 401].includes(e.status)) { justTyped = ""; throw new Trouble(401, W.errors.wrongSignIn); } throw e; } });
  useEffect(() => { if (justTyped && !ready) void begin(); }, []);
  const key = ready ? new URL(ready.totpURI).searchParams.get("secret") ?? "" : "";
  if (on && ready) return <div className="narrow"><Head title={E.codesTitle} lead={E.codesLead} /><Card cls="chosen"><ul className="key">{ready.backupCodes.map(c => <li key={c}>{c}</li>)}</ul><Moves><Button onClick={() => saveFile("pact-codes.txt", ready.backupCodes.join("\n") + "\n", "text/plain")}>{E.saveCodes}</Button><Button main onClick={() => { justTyped = ""; void reload().then(done); }}>{E.printed}</Button></Moves></Card></div>;
  return <div className="narrow"><Head title={E.twoTitle} lead={E.twoLead} />
    {!ready ? <form className="card chosen" onSubmit={stop(() => void begin())}><Field label={W.common.password} hint={E.needPassword} type="password" auto="current-password" value={password} set={setPassword} required /><After work={work} /><Moves><Button main submit busy={work.busy}>{E.start}</Button></Moves></form>
      : <form className="card chosen" onSubmit={stop(() => void work.run(async () => { try { await ask("auth/two-factor/verify-totp", { code: code.replace(/\D/g, "") }); } catch (e) { if (e instanceof Trouble && e.status >= 400 && e.status !== 429) throw new Trouble(401, W.errors.wrongCode); throw e; } setOn(true); }))}>
        <ol className="spaced"><li><strong>{E.two1}</strong><br /><span className="soft">{E.two1More}</span></li><li><strong>{E.two2}</strong><PictureCode text={ready.totpURI} label={E.picture} /><p><a className="button" href={ready.totpURI}>{E.sameDevice}</a></p><p className="soft">{E.two2More}</p><p className="key">{key}</p></li><li><Field label={<strong>{E.two3}</strong>} mode="numeric" auto="one-time-code" value={code} set={setCode} required /></li></ol>
        <After work={work} /><Moves><Button main submit busy={work.busy}>{E.check}</Button></Moves></form>}</div>;
}

export function Join({ code }: { code: string }) {
  const { me, reload } = useMe(), look = useAsk<{ project: string; name: string; email: string }>("invitation.look", { key: code }), work = useDo(), [name, setName] = useState(""), [password, setPassword] = useState(""), [old, setOld] = useState(false);
  if (look.trouble) return <div className="narrow"><Head title={E.join} /><Oops trouble={look.trouble.status === 404 ? new Trouble(404, E.joinGone) : look.trouble} /></div>;
  if (old && !me) return <SignIn />;
  return <Shown from={look}>{v => <div className="narrow"><Head title={E.join} lead={E.joinLead(v.name)}><p>{E.joinAs(v.email)}</p></Head>
    {me ? me.email !== v.email ? <Card cls="chosen"><p>! {E.joinOther}</p><Moves><Button onClick={() => void work.run(async () => { await ask("auth/sign-out"); await reload(); })}>{W.menu.signOut}</Button></Moves></Card>
      : <Card cls="chosen"><p>{E.joinIn(me.name)}</p><After work={work} /><Moves><Button main busy={work.busy} onClick={() => void work.run(async () => { const { project } = await ask("invitation.accept", { key: code }); await reload(); go(`#/p/${project}`); })}>{E.joinGo}</Button></Moves></Card>
      : <form className="card chosen" onSubmit={stop(() => void work.run(async () => { const { project } = await ask("invitation.accept", { key: code, name, password }); await enter(v.email, password); await reload(); go(`#/p/${project}`); }))}>
        <h2>{E.joinNew}</h2><Field label={E.yourName} auto="name" value={name} set={setName} required /><Field label={E.choose} hint={E.chooseHint} type="password" auto="new-password" value={password} set={setPassword} required /><After work={work} />
        <Moves><Button main submit busy={work.busy}>{E.joinGo}</Button><Button plain onClick={() => setOld(true)}>{E.haveAccount}</Button></Moves></form>}</div>}</Shown>;
}

// The way to the page about the whole copy. Only the person it belongs to sees this.
export const ThisPact = () => <Card title={W.copy.card}><p>{W.copy.lead}</p><Moves><Go to="#/copy">{W.copy.go}</Go></Moves></Card>;
export function AccountPage() {
  const { me, reload } = useMe(), A = W.account, work = useDo(), more = useDo(), [now, setNow] = useState(""), [next, setNext] = useState(""), [two, setTwo] = useState(false), [codes, setCodes] = useState<string[] | null>(null), [again, setAgain] = useState("");
  if (!me) return null;
  if (two) return <TwoSteps done={() => setTwo(false)} />;
  return <><Head title={A.title} lead={`${me.name}, ${me.email}`} />
    <Card title={E.twoTitle.replace("Turn on two", "Two")}><p>{me.twoStep ? <strong className="status-good">✓ {A.twoOn}</strong> : <strong className="status-watch">! {A.twoOff}</strong>}</p>
      {me.twoStep ? <form onSubmit={stop(() => void more.run(async () => { setCodes((await ask("auth/two-factor/generate-backup-codes", { password: again })).backupCodes); setAgain(""); }))}><h3>{A.newCodes}</h3><p className="quiet">{A.newCodesMore}</p><Field label={W.common.password} type="password" auto="current-password" value={again} set={setAgain} required /><After work={more} />{codes ? <><ul className="key">{codes.map(c => <li key={c}>{c}</li>)}</ul><Copy text={codes.join("\n")}>{W.common.copied.replace("✓ Copied", "Copy them")}</Copy></> : <Moves><Button submit busy={more.busy}>{A.newCodes}</Button></Moves>}</form> : <Moves><Button main onClick={() => setTwo(true)}>{A.turnOn}</Button></Moves>}</Card>
    <form className="card" onSubmit={stop(() => void work.run(async () => { try { await ask("auth/change-password", { currentPassword: now, newPassword: next }); } catch (e) { if (e instanceof Trouble && e.status === 400) throw new Trouble(400, next.length < 12 ? E.chooseHint : W.errors.wrongSignIn); throw e; } setNow(""); setNext(""); return A.changed; }))}><h2>{A.password}</h2><Field label={A.now} type="password" auto="current-password" value={now} set={setNow} required /><Field label={A.next} hint={E.chooseHint} type="password" auto="new-password" value={next} set={setNext} required /><After work={work} /><Moves><Button submit busy={work.busy}>{A.password}</Button></Moves></form>
    <Slot name="account.more" about={{}} />{me.keeper ? <ThisPact /> : null}
    <Moves><Button onClick={() => void ask("auth/sign-out").finally(() => { go("#/"); void reload(); })}>{A.out}</Button></Moves></>;
}

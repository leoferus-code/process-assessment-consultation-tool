// Asking the server. Every screen goes through here, so a mistake always comes back as a plain sentence.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Problem as One } from "../../engine/src/index.ts";
import { W } from "./words.ts";

export class Trouble extends Error {
  status: number; problems: One[]; twoStep: boolean;
  constructor(status: number, message: string, problems: One[] = [], twoStep = false) { super(message); this.name = "Trouble"; this.status = status; this.problems = problems; this.twoStep = twoStep; }
}
const WAIT = 25; // seconds. A little longer than the server gives a part, so its plain answer still arrives.
// "wait": seconds, for an action of a part that may take longer than usual. "keep" is for a page that is closing: the browser finishes the request anyway.
export async function ask<T = any>(name: string, input: unknown = {}, { keep = false, wait = WAIT }: { keep?: boolean; wait?: number } = {}): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${name.startsWith("auth/") ? name : name.replaceAll(".", "/")}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input), credentials: "same-origin", keepalive: keep, signal: AbortSignal.timeout(wait * 1000) }); }
  catch { throw new Trouble(0, W.errors.noConnection); }
  const body = await r.json().catch(() => null);
  if (r.ok) return body as T;
  if (r.status === 429) throw new Trouble(429, W.errors.tooMany);
  throw new Trouble(r.status, body?.error ?? W.errors.unknown, body?.problems ?? [], body?.twoStep === true);
}
export const troubleOf = (e: unknown): Trouble => (e instanceof Trouble ? e : new Trouble(0, W.errors.unknown));

// Several cards on one page may ask for the same thing at the same moment. Then one request serves them all.
const now = new Map<string, Promise<unknown>>();
function together<T>(key: string, what: string, given: object): Promise<T> { const same = now.get(key) as Promise<T> | undefined; if (same) return same; const mine = ask<T>(what, given).finally(() => { if (now.get(key) === mine) now.delete(key); }); now.set(key, mine); return mine; }

// Something that worked is done. A page that takes long to renew itself goes on by itself, and never makes it look as if the button is still busy.
const SOON = 1500, soon = (work: Promise<void>): Promise<void> => new Promise(done => { const t = setTimeout(done, SOON); void work.finally(() => { clearTimeout(t); done(); }); });

export interface Asked<T> { data: T | null; trouble: Trouble | null; loading: boolean; again(): Promise<void>; set(data: T): void }
// Loads something when a page opens. "input" is null while the page isn't ready to ask.
// "every" asks again after that many seconds, while the page is in view, so new forms show up by themselves.
export function useAsk<T = any>(name: string, input: object | null, every = 0): Asked<T> {
  const [state, setState] = useState<{ data: T | null; trouble: Trouble | null; loading: boolean }>({ data: null, trouble: null, loading: true }), turn = useRef(0), key = JSON.stringify([name, input]);
  const load = useCallback(async (first: boolean) => {
    const [what, given] = JSON.parse(key) as [string, object | null], mine = ++turn.current;
    if (!given) return;
    setState(s => ({ ...s, loading: true }));
    try { const data = await (first ? together<T>(key, what, given) : ask<T>(what, given)); if (mine === turn.current) setState({ data, trouble: null, loading: false }); }
    catch (e) { if (mine === turn.current) setState({ data: null, trouble: troubleOf(e), loading: false }); }
  }, [key]), again = useCallback(() => soon(load(false)), [load]);
  useEffect(() => { setState({ data: null, trouble: null, loading: true }); void load(true); return () => { turn.current++; }; }, [load]);
  useEffect(() => {
    if (!every || !input) return;
    const [what, given] = JSON.parse(key) as [string, object], timer = setInterval(() => { if (document.visibilityState !== "visible") return; const mine = turn.current; ask<T>(what, given).then(data => { if (mine === turn.current) setState(s => (JSON.stringify(s.data) === JSON.stringify(data) ? s : { data, trouble: null, loading: false })); }, () => {}); }, every * 1000);
    return () => clearInterval(timer);
  }, [key, every]);
  return { ...state, again, set: data => setState({ data, trouble: null, loading: false }) };
}
// Runs one thing at a time, and remembers how it went. A second tap while it runs does nothing.
export function useDo() {
  const [busy, setBusy] = useState(false), [trouble, setTrouble] = useState<Trouble | null>(null), [said, setSaid] = useState(""), running = useRef(false);
  const run = useCallback(async (work: () => Promise<string | void>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true; setBusy(true); setTrouble(null); setSaid("");
    try { setSaid((await work()) ?? ""); return true; } catch (e) { if (!(e instanceof Trouble)) console.error(e); setTrouble(troubleOf(e)); return false; } finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, trouble, said, run, clear: () => { setTrouble(null); setSaid(""); } };
}

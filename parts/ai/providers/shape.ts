// The one shape every AI company's file has. The rest of PACT never knows which company answers.
// A new company is one new file here, and one line in list.ts.
import type { Ready } from "../out.ts";

// What a company's file needs from the wizard, as data, so the screens never name a company.
export interface Field { id: "key" | "address"; label: string; hint: string; needed: boolean; start?: string } // start: already filled in
export interface Step { say: string; link?: string }
export interface Connection { key: string | null; address: string | null; model: string }
export interface Model { id: string; name: string }
// What is asked. Only the gate makes one: a fixed instruction, the facts as data, and the shape of the answer.
export interface Question { instruction: string; data: Ready; shape: Record<string, unknown>; most: number }

export interface Provider {
  id: string;
  way: "key" | "own" | "pretend"; // the first question of the wizard. Later kinds, such as a plan for open-source apps, get their own word here.
  name: string;
  about: string;
  cost: string;
  needs: Field[];
  steps: Step[]; // where to find what it needs
  example?: { model: string; needs: string; link: string; checked: string }; // one model to begin with. Models change often, so it carries the day somebody looked.
  home: string | null; // the company's own address. Null: the owner gives one.
  room: number; // how many letters of facts fit in one question
  models(c: Omit<Connection, "model">, net: Net): Promise<Model[]>; // asked at the service, never a fixed list
  ask(c: Connection, q: Question, net: Net): Promise<string>;
}

// The way out. Tests give their own "fetch". "limit" is the time for the whole question, in milliseconds.
export interface Net { fetch: typeof fetch; limit: number; again?: () => Promise<boolean> } // again: may the same question go out once more?

// Every company's errors become one of these. "say" is what went wrong, "fix" is what to do.
export const REASONS = {
  "wrong-key": { say: "The AI company doesn't accept this key.", fix: "Copy the key again, all of it, and paste it here. If that doesn't help, make a new key." },
  "no-money": { say: "There is no money left on the AI account, or its spending limit is reached.", fix: "Add money or raise the limit on the AI company's own page. PACT can't do that." },
  "too-many": { say: "The AI got too many requests in a short time.", fix: "Wait a few minutes, then try again." },
  "used-up": { say: "The number of AI requests for this month is used up.", fix: "Everything else keeps working. The person who runs this PACT can raise it." },
  "no-model": { say: "The AI service doesn't have this model, or this key may not use it.", fix: "Choose another model." },
  "unreachable": { say: "PACT can't reach an AI service at this address.", fix: "Check the address, and check that the AI service is running." },
  "refused": { say: "The AI service said no to this request.", fix: "Try again, or choose another model. Check that the key is allowed to use models." },
  "cut-off": { say: "The AI stopped in the middle of its answer.", fix: "Try again, or choose another model." },
  "nonsense": { say: "The AI's answer made no sense to PACT.", fix: "Try again, or choose another model." },
  "too-slow": { say: "The AI took too long to answer.", fix: "Try again, or choose a faster model." },
  "too-long": { say: "There is too much to read for this model.", fix: "Choose a model that can read more, or give the model more room on your own server." },
  "not-working": { say: "The AI service has a problem right now.", fix: "Try again later. You don't need to change anything." },
} as const;
export type Reason = keyof typeof REASONS;
// "said" is the company's own sentence. It may repeat what was sent, so only the test with made-up answers shows it.
export class AiTrouble extends Error {
  readonly reason: Reason; readonly said: string | null;
  constructor(reason: Reason, said: string | null = null) { super(`${REASONS[reason].say} ${REASONS[reason].fix}`); this.name = "AiTrouble"; this.reason = reason; this.said = said; }
}

const LARGEST = 2_000_000;
export type Json = Record<string, any>;
export interface Heard { status: number; body: Json | null; text: string }

// One request. It never follows a redirect, because the key would travel along. It never passes on what fetch itself says, because that can repeat a header.
export async function send(net: Net, address: string, { key, headers = {}, body }: { key: string | null; headers?: Record<string, string>; body?: unknown }): Promise<Heard> {
  const stop = new AbortController(), clock = setTimeout(() => stop.abort(), net.limit);
  const late = new Promise<never>((_, no) => stop.signal.addEventListener("abort", () => no(new AiTrouble("too-slow")), { once: true }));
  late.catch(() => {});
  const { fetch } = net; // taken out first: a cloud host refuses a "fetch" that is called as part of something else
  const work = (async (): Promise<Heard> => {
    const r = await fetch(address, { method: body === undefined ? "GET" : "POST", redirect: "manual", signal: stop.signal, headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }), ...(key ? { authorization: `Bearer ${key}` } : {}), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (r.type === "opaqueredirect" || (r.status >= 300 && r.status < 400)) { await r.body?.cancel().catch(() => {}); throw new AiTrouble("unreachable", "The address sends PACT on to another address. Use the final address."); }
    const reader = r.body?.getReader(), read = new TextDecoder(); let text = "", size = 0;
    for (let part; reader && !(part = await reader.read()).done; ) { size += part.value.length; if (size > LARGEST) { await reader.cancel().catch(() => {}); throw new AiTrouble("nonsense"); } text += read.decode(part.value, { stream: true }); }
    text += read.decode();
    let json: unknown; try { json = JSON.parse(text); } catch { json = null; }
    return { status: r.status, body: json && typeof json === "object" && !Array.isArray(json) ? (json as Json) : null, text };
  })();
  try { return await Promise.race([work, late]); }
  catch (e) { if (e instanceof AiTrouble) throw e; throw new AiTrouble(stop.signal.aborted ? "too-slow" : "unreachable"); }
  finally { clearTimeout(clock); work.catch(() => {}); stop.abort(); }
}

// What the company said about an error, short, and without the key.
export function said(h: Heard, key: string | null): string | null {
  const e = h.body?.error, words = typeof e === "string" ? e : typeof e?.message === "string" ? e.message : typeof h.body?.message === "string" ? h.body.message : null;
  // Companies repeat a wrong key with stars in the middle. That goes too.
  return words ? (key ? words.replaceAll(key, "(the key)") : words).replace(/\b(sk|key)-[\w*.-]{4,}/gi, "(the key)").slice(0, 300) : null;
}
// Which reason fits, when the company gave no clearer code.
export function byStatus(status: number): Reason {
  return status === 401 ? "wrong-key" : status === 402 ? "no-money" : status === 404 ? "unreachable" : status === 413 ? "too-long" : status === 429 ? "too-many" : status === 408 || status === 504 ? "too-slow" : status >= 500 ? "not-working" : "refused";
}
// Some companies tell "no money" and "too long" only in words. This is a hint to choose the clearer sentence, nothing depends on it.
export const inWords = (words: string | null): Reason | null => !words ? null : /credit balance|usage limits|spend(ing)? limit|exceeded your current quota/i.test(words) ? "no-money" : /prompt is too long|context (length|window|size)|maximum context|exceed_context/i.test(words) ? "too-long" : null;

// Older and smaller models don't know every setting. If a service refuses the request as wrong, it gets it once more without the extras.
// The instruction itself also asks for the shape, so the answer can still be read.
export async function withExtras(net: Net, first: () => Promise<Heard>, plain: () => Promise<Heard>): Promise<Heard> {
  const h = await first();
  if (h.status !== 400 && h.status !== 422 && h.status !== 501) return h;
  if (net.again && !(await net.again())) throw new AiTrouble("used-up");
  return plain();
}

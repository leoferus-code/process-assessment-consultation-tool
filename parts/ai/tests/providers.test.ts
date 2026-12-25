import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { ask, models, prepare, SAMPLE } from "../gate.ts";
import type { Chosen, Fact, Setting, Use } from "../gate.ts";
import { KEEP } from "../providers/openai.ts";
import { PROVIDERS } from "../providers/list.ts";
import { AiTrouble, REASONS } from "../providers/shape.ts";
import type { Reason } from "../providers/shape.ts";
import { KEYS, MODEL, pretendServer } from "./pretend-server.ts";
import type { Kind, Mode } from "./pretend-server.ts";

const plain: Setting = { switches: { names: false, comments: true }, people: ["Robin Example"], smallest: 2, room: 200_000 };
const words = (about: "column" | "question" | "task", what: string): Fact => ({ about, kind: "official", released: true, hidden: false, ref: what, facts: { what } });
const wrote = (who: string, text: string): Fact => ({ about: "comment", kind: "comment", released: true, hidden: false, ref: who, who, facts: { what: "", wrote: text } });
const FACTS: Record<Use, Fact[]> = { explain: SAMPLE, ask: SAMPLE, step: [...SAMPLE, words("task", "Make a list of who helps with what.")], themes: [wrote("a", "The queue is long"), wrote("b", "Waiting in a queue")], map: [words("column", "How long did you wait today"), words("question", "How long do you wait?")] };
const mine = (kind: Kind) => kind === "own" || kind === "ollama";
// One failure, one reason, whichever company it is.
const FAILS: [Mode, Reason, Reason?][] = [["slow", "too-slow"], ["drip", "too-slow"], ["hang-up", "unreachable"], ["cut-off", "cut-off"], ["words", "nonsense"], ["empty", "nonsense"], ["huge", "nonsense"], ["not-json", "nonsense", "unreachable"], ["web-page", "nonsense", "unreachable"], ["redirect", "unreachable"], ["bad-key", "wrong-key"], ["no-credit", "no-money"], ["spend-cap", "no-money"], ["own-limit", "no-money"], ["too-many", "too-many"], ["forbidden", "refused"], ["no-model", "no-model"], ["too-long", "too-long"], ["too-large", "too-long"], ["overloaded", "not-working"], ["broken", "not-working"], ["timeout", "too-slow"], ["text-error", "not-working"]];

for (const kind of ["claude", "openai", "ollama", "own"] as Kind[]) describe(`The published format of "${kind}"`, () => {
  let server: Awaited<ReturnType<typeof pretendServer>>, to: Chosen;
  before(async () => { server = await pretendServer(kind); to = { provider: kind, key: mine(kind) ? null : KEYS[kind], address: mine(kind) ? server.url : null, model: MODEL[kind], own: true }; });
  after(() => server.close());
  const go = (use: Use, mode: Mode, seconds = 20, more: Partial<Chosen> = {}) => { server.set(mode); return ask(prepare(use, FACTS[use], plain), { ...to, ...more }, { fetch: server.fetch, seconds }); };

  test("every use gets a good answer from a valid request", async () => {
    for (const use of Object.keys(FACTS) as Use[]) { const n = server.seen.length, a = await go(use, "good"); assert.ok(a.parts.length && (use === "map" || a.usable), use); assert.equal(server.seen.length, n + 1, "one request is enough"); }
  });
  test("the list of models comes from the service, without the ones that can't write", async () => {
    server.set("good"); const list = await models(to, { fetch: server.fetch }); assert.equal(list[0]!.id, MODEL[kind]); assert.ok(!list.some(m => /image|embed|realtime|whisper/.test(m.id)));
  });
  for (const mode of ["fenced", "old-model", ...(mine(kind) ? ["thinks"] : [])] as Mode[]) test(`it copes with "${mode}"`, async () => { assert.ok((await go("explain", mode as Mode)).usable); });
  test("each failure has its own plain reason, and the key is in none of them", async () => {
    const more: Record<Kind, typeof FAILS> = {
      claude: [["refuses", "refused"], ["too-full", "cut-off"], ["no-shape", "nonsense"], ["ramp", "too-many"]], openai: [["refuses", "refused"], ["safety", "refused"], ["error-in-200", "not-working"], ["ramp", "too-many"]],
      own: [["refuses", "refused"], ["safety", "refused"], ["error-in-200", "not-working"], ["ramp", "not-working"], ["leaves-out", "too-long"]], ollama: [["error-in-200", "not-working"], ["ramp", "not-working"], ["leaves-out", "too-long"]],
    };
    for (const [mode, reason, own] of [...FAILS, ...more[kind]])
      await assert.rejects(go("explain", mode, mode === "slow" || mode === "drip" ? 0.3 : 20), (e: AiTrouble) => { assert.ok(e instanceof AiTrouble, `${mode}: ${e}`); assert.equal(e.reason, mine(kind) && own ? own : reason, mode); assert.ok(e.message.startsWith(REASONS[e.reason].say)); assert.ok(!JSON.stringify([e.message, e.said, e.stack]).includes("0123456789")); assert.ok(!/\*\*\*/.test(e.said ?? "")); return true; });
  });
  test("the key never goes to another address after a redirect", async () => {
    const n = server.seen.length; await assert.rejects(go("explain", "redirect", 20, { key: KEYS[kind] })); assert.deepEqual(server.seen.slice(n).map(s => s.path).filter(p => p === "/elsewhere"), []);
  });
  test("wrong numbers, invented sources and revealed names are marked", async () => {
    for (const [mode, flag] of [["wrong-numbers", "number"], ["invented-source", "source"], ["reveals", "name"]] as [Mode, string][]) { const a = await go("explain", mode); assert.ok(!a.usable && a.parts[0]!.flags.some(f => f.is === flag), mode); assert.doesNotMatch(JSON.stringify(a), /Robin/); }
  });
  test("a wrong key and nobody at the address", async () => {
    if (!mine(kind)) await assert.rejects(go("explain", "good", 20, { key: "sk-wrong" }), (e: AiTrouble) => e.reason === "wrong-key");
    await assert.rejects(ask(prepare("explain", SAMPLE, plain), { ...to, address: "http://127.0.0.1:9" }, { fetch: (() => Promise.reject(new TypeError("fetch failed"))) as typeof fetch }), (e: AiTrouble) => e.reason === "unreachable");
  });
});

test("privacy settings of the companies: nothing is kept that doesn't have to be", async () => {
  const s = await pretendServer("openai"); await ask(prepare("explain", SAMPLE, plain), { provider: "openai", key: KEYS.openai, address: null, model: MODEL.openai, own: true }, { fetch: s.fetch }); assert.equal(s.seen[0]!.body[KEEP], false); await s.close();
});
test("an own server with a key gets it, and one without gets no header", async () => {
  const s = await pretendServer("own", "good", { needsKey: true }), c: Chosen = { provider: "own", key: KEYS.own, address: s.url, model: MODEL.own, own: true };
  assert.ok((await ask(prepare("explain", SAMPLE, plain), c, { fetch: s.fetch })).usable);
  await assert.rejects(ask(prepare("explain", SAMPLE, plain), { ...c, key: null }, { fetch: s.fetch }), (e: AiTrouble) => e.reason === "wrong-key"); assert.equal(s.seen.at(-1)!.headers.authorization, undefined); await s.close();
});
test("the pretend AI inside PACT answers every use without sending anything", async () => {
  const never = (() => { throw new Error("sent"); }) as unknown as typeof fetch;
  for (const use of Object.keys(FACTS) as Use[]) assert.ok((await ask(prepare(use, FACTS[use], plain), { provider: "pretend", key: null, address: null, model: "pretend", own: false }, { fetch: never })).usable, use);
});
test("every company has the same shape, and says in plain words what it needs", () => {
  assert.equal(new Set(PROVIDERS.map(p => p.id)).size, PROVIDERS.length);
  for (const p of PROVIDERS) { assert.ok(p.name && p.about && p.cost && (p.way === "pretend" || p.steps.length)); for (const s of p.steps) assert.ok(!s.link || s.link.startsWith("https://")); if (p.home) assert.ok(p.home.startsWith("https://")); }
});

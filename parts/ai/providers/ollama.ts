// Ollama, a free program that runs AI models on the client's own computer. In its own format, because only that can say how much the model may read.
// In the shared format Ollama gives most home computers room for about 4,000 tokens, and leaves out what doesn't fit without a word.
// Read on December 25, 2026: docs.ollama.com/api/chat, /api/tags, /api/errors, /context-length, /capabilities/structured-outputs, /capabilities/thinking, and api/types.go in github.com/ollama/ollama ("truncate" and "shift").
import { AiTrouble, byStatus, inWords, said, send, withExtras } from "./shape.ts";
import type { Heard, Provider } from "./shape.ts";

const HOLDS = 32_768, home = (address: string | null) => (address ?? "").replace(/\/v1$/, "");
const good = (h: Heard, key: string | null, asking: boolean): Heard => {
  if (h.status === 200) { if (!h.body) throw new AiTrouble("unreachable", "Something answers at this address, but it isn't Ollama."); return h; }
  const words = said(h, key);
  throw new AiTrouble(inWords(words) ?? (h.status === 404 ? (asking && words ? "no-model" : "unreachable") : byStatus(h.status)), words);
};

export default {
  id: "ollama", way: "own", name: "Ollama", about: "A free program that runs AI models on your own computer or server. Nothing leaves your own machines.", cost: "Free. It uses your own computer.",
  needs: [
    { id: "address", label: "The address of Ollama", hint: "On the same computer as PACT, this is usually right. If PACT doesn't find it, check that Ollama is open. For another computer, change the word localhost to the name or number of that computer", needed: true, start: "http://localhost:11434" },
    { id: "key", label: "Its key, if you put one in front of it", hint: "Most people don't have one. Leave it empty then.", needed: false },
  ],
  steps: [
    { say: "Install Ollama on the computer that will run the AI, and open it.", link: "https://ollama.com/download" },
    { say: "Download a model in Ollama. A bigger model often writes better, and needs a stronger computer. One to begin with is named below." },
    { say: "Leave Ollama running." },
    { say: "Does the AI run on another computer than PACT? Then allow Ollama to be reached over your own network.", link: "https://docs.ollama.com/faq" },
  ],
  // The size is from the page. What the computer needs is an estimate: the model itself, and room to read and write.
  example: { model: "gemma4:12b", needs: "The download is about 8 GB. Our estimate: a graphics card with 12 GB of memory or more. With less, take gemma4:e4b, or expect long waits.", link: "https://ollama.com/library/gemma4", checked: "2026-12-25" },
  home: null, room: 30_000,
  async models({ key, address }, net) {
    const { body } = good(await send(net, `${home(address)}/api/tags`, { key }), key, false);
    if (!Array.isArray(body!.models)) throw new AiTrouble("unreachable", "Something answers at this address, but it isn't Ollama.");
    return body!.models.map((m: any) => m?.model ?? m?.name).filter((id: unknown) => typeof id === "string" && !/embed|rerank/i.test(id)).map((id: string) => ({ id, name: id }));
  },
  async ask({ key, address, model }, q, net) {
    // Room for the question, counted on the careful side, and for the answer. "truncate: false" makes Ollama say so when it doesn't fit.
    const write = Math.min(q.most, 6000), room = Math.min(HOLDS, Math.ceil((q.instruction.length + q.data.length) / 2.5 / 4096) * 4096 + Math.ceil(write / 4096) * 4096);
    const plain = { model, messages: [{ role: "system", content: q.instruction }, { role: "user", content: q.data }], stream: false, truncate: false, shift: false, options: { num_ctx: room, num_predict: write } };
    const ask = (body: unknown) => send(net, `${home(address)}/api/chat`, { key, body });
    const { body } = good(await withExtras(net, () => ask({ ...plain, format: q.shape, think: false }), () => ask(plain)), key, true), read = body!.prompt_eval_count;
    if (body!.error) throw new AiTrouble("not-working", said({ status: 200, body, text: "" }, key));
    // An older Ollama doesn't know "truncate". When the question filled the whole room, part of it was left out.
    if (typeof read === "number" && read >= room - 8) throw new AiTrouble("too-long");
    if (body!.done_reason === "length" || body!.done === false) throw new AiTrouble("cut-off");
    if (typeof body!.message?.content !== "string") throw new AiTrouble("nonsense");
    return body!.message.content.replace(/^\s*<think>[\s\S]*?<\/think>/, "");
  },
} satisfies Provider;

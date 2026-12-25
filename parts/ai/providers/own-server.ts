// A model on the client's own server, in the format most of them share: OpenAI's chat completions. Ollama, LM Studio, vLLM and many others.
// Only settings that all three describe are sent. Read on December 25, 2026: docs.ollama.com/api/openai-compatibility, /api/errors, /context-length,
// github.com/ollama/ollama openai/openai.go, lmstudio.ai/docs/developer/openai-compat (chat-completions, structured-output), docs.vllm.ai online_serving/openai_compatible_server.
import { AiTrouble, byStatus, inWords, said, send, withExtras } from "./shape.ts";
import type { Heard, Provider, Reason } from "./shape.ts";

const CODES: Record<string, Reason> = { model_not_found: "no-model", context_length_exceeded: "too-long", insufficient_quota: "no-money", invalid_api_key: "wrong-key" };
const good = (h: Heard, key: string | null, asking: boolean): Heard => {
  if (h.status === 200) { if (!h.body) throw new AiTrouble("unreachable", "Something answers at this address, but it isn't an AI service."); return h; }
  const e = h.body?.error, words = said(h, key);
  if (h.status === 404 && !(asking && words)) throw new AiTrouble("unreachable", words); // a page that isn't there. With words, while asking, it is the model that isn't there.
  throw new AiTrouble(CODES[e?.code] ?? inWords(words) ?? (h.status === 404 ? "no-model" : byStatus(h.status)), words);
};

export default {
  id: "own", way: "own", name: "A model on your own server", about: "For example with Ollama, LM Studio or vLLM. Nothing leaves your own machines.", cost: "Free. It uses your own computer.",
  needs: [
    { id: "address", label: "The address of the AI service", hint: "Such as http://localhost:11434 for Ollama, or http://localhost:1234 for LM Studio", needed: true },
    { id: "key", label: "Its key, if it has one", hint: "Most don't. Leave it empty then.", needed: false },
  ],
  steps: [
    { say: "Install a program that runs AI models, such as Ollama, on the computer or server.", link: "https://ollama.com/download" },
    { say: "Download a model in that program, and start it." },
    { say: "Give the model room to read at least 8,000 tokens. In Ollama this is a slider called Context length.", link: "https://docs.ollama.com/context-length" },
    { say: "If the AI runs on another machine than PACT, allow that program to be reached over your own network." },
    { say: "Copy the address into the next box." },
  ],
  home: null, room: 9_000, // Ollama gives a model room for about 4,000 tokens on most home computers, and leaves out the start without a word when it is full
  async models({ key, address }, net) {
    const { body } = good(await send(net, `${address}/models`, { key }), key, false);
    if (!Array.isArray(body!.data)) throw new AiTrouble("unreachable", "Something answers at this address, but it isn't an AI service.");
    return body!.data.filter((m: any) => typeof m?.id === "string" && !/embed|whisper|rerank/i.test(m.id)).map((m: any) => ({ id: m.id, name: m.id }));
  },
  async ask({ key, address, model }, q, net) {
    const plain = { model, messages: [{ role: "system", content: q.instruction }, { role: "user", content: q.data }], max_tokens: q.most, stream: false };
    const ask = (body: unknown) => send(net, `${address}/chat/completions`, { key, body });
    const { body } = good(await withExtras(() => ask({ ...plain, response_format: { type: "json_schema", json_schema: { name: "answer", schema: q.shape } } }), () => ask(plain)), key, true);
    const one = body!.choices?.[0];
    if (body!.error) throw new AiTrouble("not-working", said({ status: 200, body, text: "" }, key)); // some send an error with a good status
    if (one?.finish_reason === "content_filter" || (one?.message?.refusal && !one.message.content)) throw new AiTrouble("refused");
    if (one?.finish_reason === "length") throw new AiTrouble("cut-off");
    if (typeof one?.message?.content !== "string") throw new AiTrouble("nonsense");
    return one.message.content.replace(/^\s*<think>[\s\S]*?<\/think>/, ""); // some models put their thinking in front
  },
} satisfies Provider;

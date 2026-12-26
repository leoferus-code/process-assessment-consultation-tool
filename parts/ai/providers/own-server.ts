// A model on the client's own server, in the format most of them share: OpenAI's chat completions. LM Studio, vLLM and many others. Ollama too, but it has its own file.
// Only settings that all of them describe are sent. Read on December 25, 2026: docs.ollama.com/api/openai-compatibility, /api/errors, /context-length,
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
  id: "own", way: "own", name: "Another program on your own server", about: "For example LM Studio or vLLM. Look for \"OpenAI compatible\" in its help. Those words only name the way programs talk to each other, and most of these programs know it. Nothing goes to OpenAI, and nothing leaves your own machines.", cost: "Free. It uses your own computer.",
  needs: [
    { id: "address", label: "The address of the AI service", hint: "For LM Studio on the same computer as PACT it is http://localhost:1234", needed: true },
    { id: "key", label: "Its key, if it has one", hint: "Most don't. Leave it empty then.", needed: false },
  ],
  steps: [
    { say: "Install a program that runs AI models on the computer or server.", link: "https://lmstudio.ai/docs/developer/core/server" },
    { say: "Download a model in that program." },
    { say: "Give the model room to read at least 8,000 tokens before you load it. This setting is often called context length. With less room, PACT stops and says so." },
    { say: "Start its server. In LM Studio this is under Developer." },
    { say: "Does the AI run on another computer than PACT? Then allow the program to be reached over your own network." },
  ],
  home: null, room: 9_000, // this format has no way to ask how much a model can read
  async models({ key, address }, net) {
    const { body } = good(await send(net, `${address}/models`, { key }), key, false);
    if (!Array.isArray(body!.data)) throw new AiTrouble("unreachable", "Something answers at this address, but it isn't an AI service.");
    return body!.data.filter((m: any) => typeof m?.id === "string" && !/embed|whisper|rerank/i.test(m.id)).map((m: any) => ({ id: m.id, name: m.id }));
  },
  async ask({ key, address, model }, q, net) {
    const plain = { model, messages: [{ role: "system", content: q.instruction }, { role: "user", content: q.data }], max_tokens: q.most, stream: false };
    const ask = (body: unknown) => send(net, `${address}/chat/completions`, { key, body });
    const { body } = good(await withExtras(net, () => ask({ ...plain, response_format: { type: "json_schema", json_schema: { name: "answer", schema: q.shape } } }), () => ask(plain)), key, true);
    const one = body!.choices?.[0];
    if (body!.error) throw new AiTrouble("not-working", said({ status: 200, body, text: "" }, key)); // some send an error with a good status
    if (one?.finish_reason === "content_filter" || (one?.message?.refusal && !one.message.content)) throw new AiTrouble("refused");
    if (one?.finish_reason === "length") throw new AiTrouble("cut-off");
    // Some programs leave out what doesn't fit, without a word. Far fewer pieces read than were sent gives that away: a piece is seldom longer than 9 letters.
    const read = body!.usage?.prompt_tokens; if (typeof read === "number" && read > 0 && (q.instruction.length + q.data.length) / read > 9) throw new AiTrouble("too-long");
    if (typeof one?.message?.content !== "string") throw new AiTrouble("nonsense");
    return one.message.content.replace(/^\s*<think>[\s\S]*?<\/think>/, ""); // some models put their thinking in front
  },
} satisfies Provider;

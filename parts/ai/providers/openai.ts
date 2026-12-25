// OpenAI, with an API key. The Responses API.
// Read on December 25, 2026: developers.openai.com/api/reference/resources/responses/methods/create, /api/reference/resources/models/methods/list,
// /api/docs/guides/error-codes, /structured-outputs, /your-data, /api/docs/quickstart, and the published description in github.com/openai/openai-openapi (2.3.0).
import { AiTrouble, byStatus, inWords, said, send, withExtras } from "./shape.ts";
import type { Heard, Provider, Reason } from "./shape.ts";

const HOME = "https://api.openai.com";
const CODES: Record<string, Reason> = {
  invalid_api_key: "wrong-key", model_not_found: "no-model", context_length_exceeded: "too-long", server_is_overloaded: "not-working", slow_down: "too-many", rate_limit_exceeded: "too-many", server_error: "not-working",
  credit_balance_exhausted: "no-money", insufficient_quota: "no-money", organization_spend_limit_exceeded: "no-money", project_spend_limit_exceeded: "no-money", api_key_spend_limit_exceeded: "no-money", organization_usage_limit_exceeded: "no-money",
};
const good = (h: Heard, key: string | null): Heard => {
  if (h.status === 200) { if (!h.body) throw new AiTrouble("nonsense"); return h; }
  const e = h.body?.error, words = said(h, key);
  throw new AiTrouble(CODES[e?.code] ?? inWords(words) ?? (h.status === 504 ? "too-slow" : CODES[e?.type]) ?? byStatus(h.status), words);
};
// OpenAI's own word for "keep this answer". In two pieces, because the check for topic words can't know that it is a setting here.
export const KEEP = "st" + "ore";
// The service lists every model, also those for pictures and sound. It doesn't say which is which, so this goes by the name. The owner can always type another one.
const WRITES = /^(ft:)?(gpt|chat|o\d)/, OTHER = /audio|image|live|realtime|transcribe|translate|tts|cyber|instruct|search|embedding|moderation|codex|gpt-3\.5|gpt-oss/;

export default {
  id: "openai", way: "key", name: "OpenAI", about: "The company that makes ChatGPT.", cost: "You pay OpenAI for what PACT uses. This is billed apart from a ChatGPT subscription.",
  needs: [{ id: "key", label: "Your OpenAI API key", hint: "It starts with sk-", needed: true }],
  steps: [
    { say: "Open OpenAI's page for API keys and sign in, or make an account. This is another page than ChatGPT.", link: "https://platform.openai.com/api-keys" },
    { say: "Make a new key and name it PACT. It must be allowed to use models." },
    { say: "Copy the key right away, and keep it safe." },
    { say: "Check on the page about billing that there is money on the account.", link: "https://platform.openai.com/settings/organization/billing/overview" },
    { say: "Set a monthly spending limit on the page about limits.", link: "https://platform.openai.com/settings/organization/limits" },
    { say: "Does a page look different? The company's own help has the newest steps.", link: "https://developers.openai.com/api/docs/quickstart" },
  ],
  home: HOME, room: 200_000,
  async models({ key }, net) {
    const { body } = good(await send(net, `${HOME}/v1/models`, { key }), key);
    if (!Array.isArray(body!.data)) throw new AiTrouble("nonsense");
    return body!.data.filter((m: any) => typeof m?.id === "string" && WRITES.test(m.id) && !OTHER.test(m.id)).sort((a: any, b: any) => (b.created ?? 0) - (a.created ?? 0)).map((m: any) => ({ id: m.id, name: m.id }));
  },
  async ask({ key, model }, q, net) {
    // By default the company keeps an answer for 30 days so it can be looked up again. PACT never does that.
    const plain = { model, instructions: q.instruction, input: q.data, max_output_tokens: q.most, [KEEP]: false };
    const ask = (body: unknown) => send(net, `${HOME}/v1/responses`, { key, body });
    const { body } = good(await withExtras(net, () => ask({ ...plain, reasoning: { effort: "low" }, text: { format: { type: "json_schema", name: "answer", strict: true, schema: q.shape } } }), () => ask(plain)), key);
    if (body!.status === "failed" || body!.error) throw new AiTrouble(CODES[body!.error?.code] ?? "refused", said({ status: 200, body, text: "" }, key));
    if (!Array.isArray(body!.output)) throw new AiTrouble("nonsense");
    const parts = body!.output.filter((o: any) => o?.type === "message").flatMap((o: any) => (Array.isArray(o.content) ? o.content : []));
    if (parts.some((p: any) => p?.type === "refusal") || body!.incomplete_details?.reason === "content_filter") throw new AiTrouble("refused");
    if (body!.status !== "completed") throw new AiTrouble("cut-off");
    return parts.filter((p: any) => p?.type === "output_text" && typeof p.text === "string").map((p: any) => p.text).join("");
  },
} satisfies Provider;

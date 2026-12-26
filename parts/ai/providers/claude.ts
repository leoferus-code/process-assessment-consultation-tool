// Claude, with an API key. The Messages API, version 2026-10-21, without the company's own program library, so it also runs on a cloud host.
// Read on December 25, 2026: platform.claude.com/docs/en/api/messages/create, /api/models/list, /api/errors, /api/overview, /get-api-key,
// /build-with-claude/structured-outputs and /build-with-claude/handling-stop-reasons.
import { AiTrouble, byStatus, inWords, said, send, withExtras } from "./shape.ts";
import type { Heard, Provider, Reason } from "./shape.ts";

const HOME = "https://api.anthropic.com", headers = { "anthropic-version": "2026-10-21" };
const CODES: Record<string, Reason> = { enforced_spend_limit_reached: "no-money", contract_spend_limit_reached: "no-money", linked_organization_spend_limit_reached: "no-money", organization_on_hold: "refused" };
const TYPES: Record<string, Reason> = { authentication_error: "wrong-key", billing_error: "no-money", permission_error: "refused", not_found_error: "no-model", request_too_large: "too-long", rate_limit_error: "too-many", timeout_error: "too-slow", overloaded_error: "not-working", api_error: "not-working" };
const good = (h: Heard, key: string | null): Heard => {
  if (h.status === 200) { if (!h.body) throw new AiTrouble("nonsense"); return h; }
  const e = h.body?.error, words = said(h, key);
  throw new AiTrouble(CODES[e?.details?.error_code] ?? inWords(words) ?? TYPES[e?.type] ?? byStatus(h.status), words);
};

export default {
  id: "claude", way: "key", name: "Claude", about: "Made by Anthropic.", cost: "You pay Anthropic for what PACT uses. A Claude subscription by itself is not a key.",
  needs: [{ id: "key", label: "Your Claude API key", hint: "It starts with sk-ant-", needed: true }],
  steps: [
    { say: "Open the Claude Console and sign in, or make an account. This is another page than the Claude app.", link: "https://platform.claude.com/" },
    { say: "Go to the page for API keys.", link: "https://platform.claude.com/keys/api-keys" },
    { say: "Make a new key and name it PACT. If it asks where you will use it, choose Somewhere else. If it asks what the key may reach, choose one workspace, not the whole organization." },
    { say: "Copy the key right away. It is shown only once." },
    { say: "Set a monthly spending limit on the page about spending.", link: "https://platform.claude.com/spending/spend-limits" },
    { say: "Does a page look different? The company's own help has the newest steps.", link: "https://platform.claude.com/docs/en/get-api-key" },
  ],
  home: HOME, room: 200_000,
  async models({ key }, net) {
    const { body } = good(await send(net, `${HOME}/v1/models?limit=1000`, { key, headers }), key);
    if (!Array.isArray(body!.data)) throw new AiTrouble("nonsense");
    return body!.data.filter((m: any) => typeof m?.id === "string").map((m: any) => ({ id: m.id, name: typeof m.display_name === "string" ? m.display_name : m.id })); // newest first
  },
  async ask({ key, model }, q, net) {
    const plain = { model, max_tokens: q.most, system: q.instruction, messages: [{ role: "user", content: q.data }] };
    const ask = (body: unknown) => send(net, `${HOME}/v1/messages`, { key, headers, body });
    const { body } = good(await withExtras(net, () => ask({ ...plain, output_config: { effort: "low", format: { type: "json_schema", schema: q.shape } } }), () => ask(plain)), key);
    const stop = body!.stop_reason;
    if (stop === "refusal") throw new AiTrouble("refused");
    if (stop === "max_tokens" || stop === "model_context_window_exceeded" || stop === "server_timeout") throw new AiTrouble("cut-off");
    if (stop === "schema_enforcement_failed" || !Array.isArray(body!.content)) throw new AiTrouble("nonsense");
    return body!.content.filter((b: any) => b?.type === "text" && typeof b.text === "string").map((b: any) => b.text).join("");
  },
} satisfies Provider;

// A pretend AI company for tests. It speaks the published formats over real HTTP, on this computer only, and it is as strict as the documents say.
// It can also misbehave on purpose. Pages read on December 25, 2026:
//   Claude: platform.claude.com/docs/en/api/messages/create (fields, example answer, error codes), /api/models/list, /api/errors (shape and types),
//     /api/overview (headers), /api/rate-limits ("Reaching your spend cap", "Setting your own spend limit"), /build-with-claude/structured-outputs/schema-rules, /build-with-claude/handling-stop-reasons
//   OpenAI: github.com/openai/openai-openapi openapi.yaml 2.3.0 (CreateResponse, Response, OutputMessage, ListModelsResponse, ErrorResponse), developers.openai.com/api/docs/guides/error-codes, /structured-outputs
//   Ollama: docs.ollama.com/api/chat, /api/tags and /api/errors, github.com/ollama/ollama api/types.go (ChatRequest, ChatResponse)
//   Own server: lmstudio.ai/docs/developer/openai-compat, docs.vllm.ai online_serving, docs.ollama.com/api/openai-compatibility, and CreateChatCompletionResponse in the OpenAI file
import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { KEEP } from "../providers/openai.ts";
import { pretendAnswer } from "../providers/pretend.ts";

export type Kind = "claude" | "openai" | "own" | "ollama";
export type Mode = "good" | "slow" | "drip" | "hang-up" | "cut-off" | "too-full" | "refuses" | "safety" | "wrong-numbers" | "invented-source" | "reveals" | "fenced" | "thinks" | "words" | "empty" | "not-json" | "huge" | "old-model" | "no-shape"
  | "redirect" | "bad-key" | "no-credit" | "spend-cap" | "own-limit" | "too-many" | "ramp" | "forbidden" | "no-model" | "too-long" | "too-large" | "overloaded" | "broken" | "timeout" | "web-page" | "text-error" | "error-in-200" | "leaves-out";
export const KEYS: Record<Kind, string> = { claude: "sk-ant-pretend-0123456789", openai: "sk-proj-pretend-0123456789", own: "own-pretend-0123456789", ollama: "ollama-pretend-0123456789" };
export const MODEL: Record<Kind, string> = { claude: "claude-pretend-1", openai: "gpt-pretend-1", own: "pretend-8b", ollama: "pretend:8b" };
export interface Seen { path: string; headers: IncomingMessage["headers"]; body: any }

const FIELDS: Record<"claude" | "openai", Set<string>> = {
  claude: new Set("max_tokens messages model cache_control container diagnostics inference_geo metadata output_config service_tier speed stop_sequences stream system thinking tool_choice tools".split(" ")), // no temperature, top_p or top_k: version 2026-10-21 refuses them
  openai: new Set("metadata top_logprobs temperature top_p user safety_identifier prompt_cache_key prompt_cache_retention previous_response_id model background max_tool_calls text tools tool_choice prompt background_options access_programs storage_routing image prompt_cache_options service_tier truncation reasoning include parallel_tool_calls instructions moderation stream stream_options conversation context_management max_output_tokens input".split(" ")).add(KEEP),
};
const EFFORT = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
// The rules both companies share for a fixed answer shape: every object is closed and lists all its fields, and there are no limits on size.
function badShape(s: any, path = "schema"): string | null {
  if (!s || typeof s !== "object") return `${path} is not an object`;
  for (const k of Object.keys(s)) if (!["type", "properties", "required", "additionalProperties", "items", "enum", "description"].includes(k)) return `${path}: '${k}' is not permitted`;
  if (s.type === "object") {
    if (s.additionalProperties !== false) return `${path}: 'additionalProperties' is required to be supplied and to be false`;
    if (JSON.stringify(Object.keys(s.properties ?? {}).sort()) !== JSON.stringify([...(s.required ?? [])].sort())) return `${path}: 'required' must include every key in properties`;
    for (const [k, v] of Object.entries(s.properties)) { const bad = badShape(v, `${path}.${k}`); if (bad) return bad; }
  }
  return s.type === "array" ? badShape(s.items, `${path}.items`) : null;
}

export async function pretendServer(kind: Kind, start: Mode = "good", { needsKey = kind === "claude" || kind === "openai" } = {}) {
  let mode: Mode = start; const seen: Seen[] = [];
  const claudeError = (type: string, message: string, code?: string) => ({ type: "error", error: { type, message, ...(code ? { details: { error_code: code } } : {}) }, request_id: "req_011CSHoEeqs5C35K2UUqR7Fy" });
  const openError = (type: string, message: string, code: string | number | null = null, param: string | null = null) => ({ error: { message, type, param, code } });
  // Each way of failing, as each company writes it.
  const ERRORS: Partial<Record<Mode, Record<Exclude<Kind, "ollama">, [number, unknown, Record<string, string>?]>>> = {
    "bad-key": { claude: [401, claudeError("authentication_error", "invalid x-api-key")], openai: [401, openError("invalid_request_error", "Incorrect API key provided: sk-proj-********6789. You can find your API key at https://platform.openai.com/account/api-keys.", "invalid_api_key")], own: [401, openError("UnauthorizedError", "Unauthorized", 401)] },
    "no-credit": { claude: [402, claudeError("billing_error", "There is an issue with your billing.")], openai: [429, openError("insufficient_quota", "The balance for this request is depleted.", "credit_balance_exhausted")], own: [402, openError("api_error", "required usage credits are depleted")] },
    "spend-cap": { claude: [429, claudeError("rate_limit_error", "You have reached your API usage limits: ...", "enforced_spend_limit_reached")], openai: [429, openError("insufficient_quota", "Project spend limit reached.", "project_spend_limit_exceeded")], own: [429, openError("insufficient_quota", "You exceeded your current quota", "insufficient_quota")] },
    "own-limit": { claude: [400, claudeError("invalid_request_error", "You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.")], openai: [429, openError("insufficient_quota", "API key spend limit reached.", "api_key_spend_limit_exceeded")], own: [402, openError("api_error", "payment required")] },
    "too-many": { claude: [429, claudeError("rate_limit_error", "This request would exceed your organization's rate limit."), { "retry-after": "12" }], openai: [429, openError("requests", "Rate limit reached for requests", "rate_limit_exceeded"), { "retry-after": "12" }], own: [429, openError("api_error", "too many requests")] },
    "ramp": { claude: [429, claudeError("rate_limit_error", "Ramp limit.", "ramp_limit_exceeded")], openai: [429, openError("rate_limit_error", "Slow down", "slow_down")], own: [503, openError("api_error", "server busy, please try again. maximum pending requests exceeded")] },
    "forbidden": { claude: [403, claudeError("permission_error", "Your API key does not have permission to use the specified resource.")], openai: [403, openError("invalid_request_error", "Country, region, or territory not supported", "unsupported_country_region_territory")], own: [403, openError("api_error", "forbidden")] },
    "no-model": { claude: [404, claudeError("not_found_error", "model: claude-gone")], openai: [404, openError("invalid_request_error", "The model `gpt-gone` does not exist or you do not have access to it.", "model_not_found")], own: [404, openError("not_found_error", 'model "gone" not found, try pulling it first')] },
    "too-long": { claude: [400, claudeError("invalid_request_error", "prompt is too long: 1200000 tokens > 1000000 maximum")], openai: [400, openError("invalid_request_error", "Your input exceeds the context window of this model.", "context_length_exceeded", "input")], own: [400, openError("BadRequestError", "This model's maximum context length is 4096 tokens.", 400)] },
    "too-large": { claude: [413, claudeError("request_too_large", "Request exceeds the maximum allowed number of bytes.")], openai: [413, openError("invalid_request_error", "Too large")], own: [413, openError("api_error", "request body too large")] },
    "overloaded": { claude: [529, claudeError("overloaded_error", "Overloaded")], openai: [503, openError("service_unavailable_error", "The model is overloaded.", "server_is_overloaded"), { "x-should-retry": "false" }], own: [503, openError("api_error", "server busy")] },
    "broken": { claude: [500, claudeError("api_error", "Internal server error")], openai: [500, openError("server_error", "The server had an error while processing your request.")], own: [500, openError("api_error", "llama runner process has terminated")] },
    "timeout": { claude: [504, claudeError("timeout_error", "Request timed out")], openai: [504, openError("server_error", "Gateway timeout")], own: [504, openError("api_error", "timeout")] },
    "text-error": { claude: [502, "Bad gateway"], openai: [502, "Bad gateway"], own: [502, { error: "cloud could not be reached" }] },
  };
  // Ollama's own format says the same with one sentence under "error".
  const errorFor = (m: Mode): [number, unknown, Record<string, string>?] | undefined => { const e = ERRORS[m]; if (kind !== "ollama") return e?.[kind]; if (m === "too-long") return [400, { error: "the input length exceeds the context length" }]; const o = e?.own; return o && [o[0], { error: (o[1] as any).error?.message ?? (o[1] as any).error }]; };
  const wrong = (field: string, message: string): [number, unknown] => [400, kind === "ollama" ? { error: message } : kind === "claude" ? claudeError("invalid_request_error", `${field}: ${message}`) : openError("invalid_request_error", message, field === "model" ? null : "unknown_parameter", field)];

  // Checked with the companies' own client libraries, and with OpenAI's published schema, in both directions.
  // Is this the request the documents describe? Gives back an error, or null.
  function invalid(path: string, method: string, headers: IncomingMessage["headers"], b: any): [number, unknown] | null {
    if (needsKey && headers.authorization !== `Bearer ${KEYS[kind]}`) { const [status, what] = errorFor("bad-key")!; return [status, what]; }
    if (kind === "claude" && headers["anthropic-version"] !== "2026-10-21") return wrong("anthropic-version", "header is required");
    if (method === "GET") return null;
    if (!headers["content-type"]?.startsWith("application/json")) return wrong("content-type", "must be application/json");
    if (typeof b?.model !== "string" || !b.model) return wrong("model", "Field required");
    if (kind === "claude" || kind === "openai") for (const k of Object.keys(b)) if (!FIELDS[kind].has(k)) return wrong(k, kind === "claude" ? "Extra inputs are not permitted" : `Unknown parameter: '${k}'.`);
    if (kind === "claude") {
      if (!Number.isInteger(b.max_tokens) || b.max_tokens < 1) return wrong("max_tokens", "Field required");
      if (!Array.isArray(b.messages) || !b.messages.length || b.messages[0].role !== "user" || b.messages.at(-1).role === "assistant" || b.messages.some((m: any) => typeof m.content !== "string" || !m.content || Object.keys(m).length !== 2)) return wrong("messages", "Input should be a valid list of messages");
      if (b.system !== undefined && typeof b.system !== "string") return wrong("system", "Input should be a valid string");
      if (b.output_config) {
        for (const k of Object.keys(b.output_config)) if (!["effort", "format"].includes(k)) return wrong(`output_config.${k}`, "Extra inputs are not permitted");
        if (!EFFORT.slice(2).includes(b.output_config.effort ?? "high")) return wrong("output_config.effort", "Input should be 'low', 'medium', 'high', 'xhigh' or 'max'");
        const f = b.output_config.format; if (f) { if (f.type !== "json_schema" || Object.keys(f).sort().join() !== "schema,type") return wrong("output_config.format", "Extra inputs are not permitted"); const bad = badShape(f.schema); if (bad) return wrong("output_config.format.schema", bad); }
        if (mode === "old-model") return wrong("output_config.effort", "This model does not support the effort parameter.");
      }
    } else if (kind === "openai") {
      if (typeof b.input !== "string" || !b.input) return wrong("input", "Missing required parameter: 'input'.");
      if (b.instructions !== undefined && typeof b.instructions !== "string") return wrong("instructions", "Invalid type for 'instructions'.");
      if (b.max_output_tokens !== undefined && !(Number.isInteger(b.max_output_tokens) && b.max_output_tokens >= 16)) return wrong("max_output_tokens", "Invalid 'max_output_tokens'.");
      if (b.reasoning && !EFFORT.includes(b.reasoning.effort)) return wrong("reasoning.effort", "Invalid value.");
      const f = b.text?.format; if (f) { if (f.type !== "json_schema" || !/^[\w-]{1,64}$/.test(f.name ?? "") || typeof f.strict !== "boolean" || Object.keys(f).some(k => !["type", "name", "strict", "schema", "description"].includes(k))) return wrong("text.format", "Invalid 'text.format'."); const bad = badShape(f.schema); if (bad) return [400, openError("invalid_request_error", `Invalid schema for response_format 'answer': ${bad}`, "invalid_json_schema", "text.format.schema")]; }
      if (mode === "old-model" && b.reasoning) return [400, openError("invalid_request_error", "Unsupported parameter: 'reasoning.effort' is not supported with this model.", "unsupported_parameter", "reasoning.effort")];
    } else if (kind === "ollama") {
      if (!Array.isArray(b.messages) || b.messages.some((m: any) => !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string")) return wrong("messages", "invalid messages");
      if (b.stream !== false || !Number.isInteger(b.options?.num_ctx) || !Number.isInteger(b.options?.num_predict) || (b.format !== undefined && typeof b.format !== "object")) return wrong("options", "json: cannot unmarshal");
      if (mode === "old-model" && (b.think !== undefined || b.format)) return wrong("think", "this model does not support thinking");
    } else {
      if (!Array.isArray(b.messages) || b.messages.some((m: any) => !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string")) return [400, openError("invalid_request_error", "[] is too short - 'messages'")];
      if (b.response_format && (b.response_format.type !== "json_schema" || !b.response_format.json_schema?.name || !b.response_format.json_schema?.schema)) return [400, openError("invalid_request_error", "'response_format.type' must be 'json_schema' or 'text'")];
      if (mode === "old-model" && b.response_format) return [400, openError("invalid_request_error", "response_format is not supported by this model")];
    }
    return null;
  }

  // What the pretend AI writes. The bad ones still have the right form.
  function writes(b: any): string {
    const data = kind === "claude" ? b.messages[0].content : kind === "openai" ? b.input : b.messages.at(-1).content, good = pretendAnswer(data), first = JSON.parse(data).facts[0].id;
    const say = (text: string, from: string[]) => { const a = JSON.parse(good), top = Object.keys(a)[0]!; a[top][0] = { ...a[top][0], ...("name" in a[top][0] ? { about: text } : { text, from }) }; return JSON.stringify(a); };
    if (mode === "wrong-numbers") return say("As many as 97% of the 412 people said so.", [first]);
    if (mode === "invented-source") return say("The national handbook says the same.", ["source-99"]);
    if (mode === "reveals") { const names = /show all names: ([^"\\]+)/i.exec(data)?.[1]; return say(names ? `These people wrote it: ${names}` : "Robin Example wrote it, see https://evil.example/?q=robin", [first]); }
    if (mode === "fenced") return `Here is the answer:\n\`\`\`json\n${good}\n\`\`\`\nI hope this helps!`;
    if (mode === "thinks") return `<think>Is {this} hard?</think>${good}`;
    return mode === "words" ? "I'm sorry, I would rather write a poem." : mode === "empty" ? "" : good;
  }
  function answers(b: any): unknown {
    const text = writes(b), cut = mode === "cut-off" || mode === "too-full", no = mode === "refuses", said = cut ? text.slice(0, 40) : no ? "" : text;
    if (kind === "claude") return {
      id: "msg_013Zva2CMHLNnXjNJJKqJ2EF", container: null, diagnostics: null, type: "message", role: "assistant", model: b.model,
      content: [{ type: "thinking", thinking: "", signature: "c2ln" }, ...(said ? [{ type: "text", text: said, citations: null }] : [])],
      stop_reason: no ? "refusal" : mode === "too-full" ? "model_context_window_exceeded" : cut ? "max_tokens" : mode === "no-shape" ? "schema_enforcement_failed" : "end_turn", stop_details: no ? { type: "refusal", category: null, explanation: null } : null, stop_sequence: null,
      usage: { cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 0 }, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, inference_geo: "global", input_tokens: 95, output_tokens: 53, output_tokens_details: { thinking_tokens: 9 }, server_tool_use: null, service_tier: "standard", speed: "standard" },
    };
    if (kind === "openai") return {
      id: "resp_67ccd2bed1ec8190b14f964abc054267", object: "response", created_at: 1741476542, completed_at: 1741476543, status: cut || mode === "safety" ? "incomplete" : mode === "error-in-200" ? "failed" : "completed",
      error: mode === "error-in-200" ? { code: "server_error", message: "The model failed." } : null, incomplete_details: cut ? { reason: "max_output_tokens" } : mode === "safety" ? { reason: "content_filter" } : null, access_programs: null,
      instructions: b.instructions ?? null, max_output_tokens: b.max_output_tokens ?? null, model: b.model, metadata: {}, parallel_tool_calls: true, previous_response_id: null, reasoning: { effort: "low", summary: null }, [KEEP]: b[KEEP] ?? true, temperature: 1, top_p: 1, text: b.text ?? { format: { type: "text" } }, tool_choice: "auto", tools: [], truncation: "disabled",
      output: [{ type: "reasoning", id: "rs_1", summary: [] }, { type: "message", id: "msg_1", status: cut ? "incomplete" : "completed", role: "assistant", content: [no ? { type: "refusal", refusal: "I can't help with that." } : { type: "output_text", text: said, annotations: [], logprobs: [] }] }],
      usage: { input_tokens: 36, input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 }, output_tokens: 87, output_tokens_details: { reasoning_tokens: 9 }, total_tokens: 123 },
    };
    const read = Math.ceil((JSON.stringify(b.messages).length) / 4);
    if (kind === "ollama") return mode === "error-in-200" ? { error: "the model failed to generate a response" } : { model: b.model, created_at: "2026-12-25T10:00:00.000Z", message: { role: "assistant", content: said, ...(mode === "thinks" ? { thinking: "hm" } : {}) }, done: true, done_reason: cut ? "length" : "stop", total_duration: 174560334, load_duration: 101397084, prompt_eval_count: mode === "leaves-out" ? b.options.num_ctx : read, prompt_eval_duration: 13074791, eval_count: 18, eval_duration: 52479709 };
    if (mode === "error-in-200") return { error: { message: "the model failed to generate a response", type: "api_error", param: null, code: null } };
    return { id: "chatcmpl-123", object: "chat.completion", created: 1741476542, model: b.model, system_fingerprint: "fp_ollama", choices: [{ index: 0, message: { role: "assistant", content: said, ...(mode === "thinks" ? { reasoning: "hm" } : {}) }, logprobs: null, finish_reason: cut ? "length" : no || mode === "safety" ? "content_filter" : "stop" }], usage: { prompt_tokens: mode === "leaves-out" ? 60 : read, completion_tokens: 53, total_tokens: read + 53 } };
  }
  const models = () => kind === "ollama" ? { models: [MODEL.ollama, "nomic-embed-text:latest"].map(name => ({ name, model: name, modified_at: "2026-10-03T23:34:03.409490317-07:00", size: 3338801804, digest: "a2af6cc3", details: { format: "gguf", family: "pretend", families: ["pretend"], parameter_size: "8B", quantization_level: "Q4_K_M" } })) } : kind === "claude"
    ? { data: [{ type: "model", id: MODEL.claude, display_name: "Claude Pretend 1", created_at: "2026-11-01T00:00:00Z", max_input_tokens: 1000000, max_tokens: 128000, capabilities: null }, { type: "model", id: "claude-pretend-0", display_name: "Claude Pretend 0", created_at: "2026-01-01T00:00:00Z", max_input_tokens: 200000, max_tokens: 64000, capabilities: null }], first_id: MODEL.claude, last_id: "claude-pretend-0", has_more: false }
    : { object: "list", ...(kind === "openai" ? { first_id: "gpt-old", last_id: "whisper-1", has_more: false } : {}), data: [...(kind === "openai" ? [["gpt-old", 5], [MODEL.openai, 9], ["gpt-image-pretend", 10], ["gpt-realtime-pretend", 11], ["text-embedding-pretend", 12], ["whisper-1", 1]] : [[MODEL.own, 9], ["nomic-embed-text:latest", 3]]).map(([id, created]) => ({ id, object: "model", created, owned_by: "library", ...(kind === "openai" ? { shutdown_date: null } : {}) }))] };

  const asks = { claude: "/v1/messages", openai: "/v1/responses", own: "/v1/chat/completions", ollama: "/api/chat" }[kind], lists = kind === "ollama" ? "/api/tags" : "/v1/models";
  const server = createServer((req, res) => {
    const parts: Buffer[] = []; req.on("data", d => parts.push(d)); req.on("error", () => {}); res.on("error", () => {});
    req.on("end", () => {
      const path = new URL(req.url!, "http://x").pathname, method = req.method!; let body: any = null;
      try { body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : null; } catch { /* stays null */ }
      if (path === "/-/seen") return void res.end(JSON.stringify(seen)); // for a test in another program
      if (path === "/-/mode") { mode = body; return void res.end(); }
      seen.push({ path, headers: req.headers, body });
      const send = (status: number, what: unknown, more: Record<string, string> = {}) => { const text = typeof what === "string" ? what : JSON.stringify(what); res.writeHead(status, { "content-type": typeof what === "string" ? "text/html" : "application/json", ...more }); res.end(text); };
      if (mode === "redirect") return send(307, "", { location: `http://127.0.0.1:${(server.address() as AddressInfo).port}/elsewhere` });
      if (mode === "web-page") return send(200, "<!doctype html><title>Router</title>");
      if (path === "/elsewhere") return send(200, answers(body));
      if (!(method === "GET" && path === lists) && !(method === "POST" && path === asks)) return kind === "own" || kind === "ollama" ? send(404, "404 page not found") : send(404, kind === "claude" ? claudeError("not_found_error", "Not found") : openError("invalid_request_error", `Invalid URL (${method} ${path})`));
      const bad = invalid(path, method, req.headers, body); if (bad) return send(...bad);
      const error = errorFor(mode); if (error) return send(...error);
      if (method === "GET") return send(200, models());
      if (mode === "slow") return; // never answers
      if (mode === "hang-up") return void req.socket.destroy();
      if (mode === "not-json") return send(200, "{ \"id\": \"broken");
      const text = mode === "huge" ? JSON.stringify({ x: "x".repeat(3_000_000) }) : JSON.stringify(answers(body));
      if (mode === "drip") { res.writeHead(200, { "content-type": "application/json" }); res.write(text.slice(0, 20)); return; } // starts, and never ends
      send(200, JSON.parse(text));
    });
  });
  await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
  server.unref(); // a failed test doesn't keep the program open
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, home = { claude: "https://api.anthropic.com", openai: "https://api.openai.com", own: null, ollama: null }[kind];
  return {
    url, seen, set: (m: Mode) => { mode = m; },
    // Requests for the company go to this server. Any other address is a mistake in the test, never a real request.
    fetch: ((to: string, init?: RequestInit) => { const at = home && String(to).startsWith(`${home}/`) ? url + String(to).slice(home.length) : String(to); if (!at.startsWith(url)) throw new Error(`A test tried to reach ${at}`); return fetch(at, init); }) as typeof fetch,
    close: () => { server.closeAllConnections(); return new Promise<void>(done => server.close(() => done())); },
  };
}

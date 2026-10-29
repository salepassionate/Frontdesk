// Server-only. The OpenAI-compatible provider adapter: OpenAI itself, or anything speaking the
// same chat-completions API (Groq, DeepSeek, Together, a local Ollama, etc.) via a custom
// `baseUrl`. Mirrors gemini.ts's exported shape so src/lib/llm.ts can dispatch between them.

import type { ChatMessage, FunctionDeclaration, LlmOptions, ToolCall, ToolStepResult } from './llm-types';

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
export const DEFAULT_MODEL = 'gpt-4o-mini';

function resolve(options: LlmOptions, missing: string) {
  const apiKey = options.apiKey?.trim();
  if (!apiKey) throw new Error(missing);
  const baseUrl = (options.baseUrl?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const models = (options.models ?? []).filter(Boolean);
  return { apiKey, baseUrl, models: models.length ? models : [DEFAULT_MODEL] };
}

// `content` is a plain string for text-only messages, or an array of OpenAI "content parts"
// (text/image_url) for a vision request — the API accepts either shape for an outgoing message.
type MessageContent = string | null | { type: string; text?: string; image_url?: { url: string } }[];
type ChatCompletionMessage = { role: string; content: MessageContent; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[]; tool_call_id?: string };

async function complete(
  messages: ChatCompletionMessage[], apiKey: string, baseUrl: string, models: string[], busy: string,
  extra: Record<string, unknown> = {}, timeout = 60_000,
): Promise<{ message: ChatCompletionMessage; model: string; inputTokens: number; outputTokens: number }> {
  for (const model of models) {
    const response = await fetchWithRetry(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, ...extra }),
      signal: AbortSignal.timeout(timeout),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429 || response.status === 503) continue;
      throw new Error(body?.error?.message ?? `The AI provider returned HTTP ${response.status}`);
    }
    const message = body?.choices?.[0]?.message ?? { role: 'assistant', content: '' };
    return {
      message, model,
      inputTokens: Number(body?.usage?.prompt_tokens ?? 0),
      outputTokens: Number(body?.usage?.completion_tokens ?? 0),
    };
  }
  throw new Error(busy);
}

const textOf = (content: MessageContent) => (typeof content === 'string' ? content : '');

// Same defensive retry as gemini.ts's fetchWithRetry: a connection-level failure (DNS/TLS/timeout)
// reaching the provider is not the same as the provider rejecting the request, and shouldn't fail
// the whole call on the first blip.
async function fetchWithRetry(url: string, init: RequestInit, attempts = 3): Promise<Response> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { return await fetch(url, init); }
    catch (error) {
      if (attempt === attempts) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * attempt));
    }
  }
  throw new Error('unreachable');
}

/** The model's JSON answer to `prompt`, shaped like `schema` — asked for in the prompt itself
 * (not every OpenAI-compatible provider supports strict schema-constrained output), then parsed. */
export async function generateJson<T>(prompt: string, schema: object, { maxOutputTokens = 16_000, ...options }: { maxOutputTokens?: number } & LlmOptions = {}): Promise<T> {
  const { apiKey, baseUrl, models } = resolve(options, 'Add an OpenAI-compatible API key, or your own key in AI Agents.');
  const withSchema = `${prompt}\n\nRespond with ONLY a single JSON value (no markdown fences, no commentary) matching exactly this JSON Schema:\n${JSON.stringify(schema)}`;
  const { message } = await complete(
    [{ role: 'user', content: withSchema }], apiKey, baseUrl, models,
    'The AI provider is busy right now — wait a minute and try again.',
    { temperature: options.temperature ?? 0.1, max_tokens: maxOutputTokens, response_format: { type: 'json_object' } },
    180_000,
  );
  const text = textOf(message.content).trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try { return JSON.parse(text) as T; }
  catch { throw new Error('The AI returned an incomplete answer — try again, or import fewer pages.'); }
}

const imagePart = (image: { bytes: Buffer; type: string }) =>
  ({ type: 'image_url', image_url: { url: `data:${image.type};base64,${image.bytes.toString('base64')}` } }) as const;

/** One short reply for a prompt plus an image. */
export async function describeImage(prompt: string, image: { bytes: Buffer; type: string }, options: LlmOptions = {}) {
  const { apiKey, baseUrl, models } = resolve(options, 'Add an OpenAI-compatible API key to suggest captions.');
  const { message } = await complete(
    [{ role: 'user', content: [{ type: 'text', text: prompt }, imagePart(image)] }], apiKey, baseUrl, models,
    'The AI provider is busy right now — try again in a minute.',
    { temperature: options.temperature ?? 0.3, max_tokens: 120 }, 30_000,
  );
  const text = textOf(message.content).trim();
  if (!text) throw new Error('The AI did not describe this photo — write the caption yourself.');
  return text.replace(/^["'\s]+|["'\s]+$/g, '');
}

/** Plain text answer, with the tokens it used. */
export async function generateText(
  { system, prompt, images = [], maxOutputTokens = 1_000, ...options }:
  { system?: string; prompt: string; images?: { bytes: Buffer; type: string }[]; maxOutputTokens?: number } & LlmOptions,
) {
  const { apiKey, baseUrl, models } = resolve(options, 'Add an OpenAI-compatible API key, or your own key in AI Agents.');
  const content: MessageContent = images.length ? [{ type: 'text', text: prompt }, ...images.map(imagePart)] : prompt;
  const messages: ChatCompletionMessage[] = [
    ...(system ? [{ role: 'system', content: system }] : []),
    { role: 'user', content },
  ];
  const { message, model, inputTokens, outputTokens } = await complete(
    messages, apiKey, baseUrl, models, 'The AI is busy right now (rate limit) — try again in a minute.',
    { temperature: options.temperature ?? 0.4, max_tokens: maxOutputTokens },
  );
  return { text: textOf(message.content).trim(), inputTokens, outputTokens, model };
}

function toOpenAiMessages(messages: ChatMessage[], system?: string): ChatCompletionMessage[] {
  const out: ChatCompletionMessage[] = system ? [{ role: 'system', content: system }] : [];
  for (const message of messages) {
    if (message.role === 'user') { out.push({ role: 'user', content: message.content }); continue; }
    if (message.role === 'tool') { out.push({ role: 'tool', tool_call_id: message.toolCallId, content: message.content }); continue; }
    out.push({
      role: 'assistant', content: message.content || null,
      ...(message.toolCalls?.length ? { tool_calls: message.toolCalls.map(call => ({ id: call.id, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } })) } : {}),
    });
  }
  return out;
}

/** One step of a tool-calling conversation: the model answers in text, or asks for tools. */
export async function generateWithTools(
  { messages, tools, system, maxOutputTokens = 2_000, ...options }:
  { messages: ChatMessage[]; tools: FunctionDeclaration[]; system?: string; maxOutputTokens?: number } & LlmOptions,
): Promise<ToolStepResult> {
  const { apiKey, baseUrl, models } = resolve(options, 'Add an OpenAI-compatible API key, or your own key in AI Agents.');
  const { message, model, inputTokens, outputTokens } = await complete(
    toOpenAiMessages(messages, system), apiKey, baseUrl, models, 'The AI is busy right now (rate limit) — try again in a minute.',
    {
      temperature: options.temperature ?? 0.3, max_tokens: maxOutputTokens,
      tools: tools.map(tool => ({ type: 'function', function: tool })),
    },
  );
  const toolCalls: ToolCall[] = (message.tool_calls ?? []).map(call => {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function.arguments || '{}'); } catch { args = {}; }
    return { id: call.id, name: call.function.name, args };
  });
  return { text: textOf(message.content), toolCalls, model, inputTokens, outputTokens };
}

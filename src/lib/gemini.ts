// Server-only. The Gemini (Google AI Studio) provider adapter — one of possibly several
// (src/lib/llm-openai.ts is the other); src/lib/llm.ts dispatches between them by the business's
// chosen provider (src/lib/ai-settings.ts). Call this module directly only for Gemini-specific
// needs (geminiConfigured, DEFAULT_MODEL); everything else should go through '@/lib/llm'.

import type { ChatMessage, FunctionDeclaration, LlmOptions, ToolCall, ToolStepResult } from './llm-types';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

export const geminiConfigured = () => Boolean(process.env.GOOGLE_API_KEY?.trim());

export type GeminiOptions = LlmOptions;

type Part = { text?: string; inline_data?: { mime_type: string; data: string } };
type Request = { parts: Part[]; system?: string; config: Record<string, unknown>; timeout: number };
type Answer = { text: string; inputTokens: number; outputTokens: number; model: string };

function resolve(options: GeminiOptions, missing: string) {
  const apiKey = options.apiKey?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) throw new Error(missing);
  const chosen = (options.models ?? []).filter(Boolean);
  const models = chosen.length ? chosen : [process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL];
  return { apiKey, models };
}

// Reaching Gemini's own servers sometimes fails at the TCP/TLS level before any HTTP response
// (seen in practice: "fetch failed" from a plain connect timeout, nothing to do with the API key
// or rate limits) — one retry clears most of these instead of failing the whole import outright.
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

/** One generateContent call; moves on to the next model when this one is rate-limited or overloaded. */
async function generate(request: Request, apiKey: string, models: string[], busy: string): Promise<Answer> {
  for (const model of models) {
    const response = await fetchWithRetry(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: request.parts }],
        ...(request.system ? { systemInstruction: { parts: [{ text: request.system }] } } : {}),
        generationConfig: request.config,
      }),
      signal: AbortSignal.timeout(request.timeout),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429 || response.status === 503) continue;
      throw new Error(body?.error?.message ?? `Gemini returned HTTP ${response.status}`);
    }
    const text = (body?.candidates?.[0]?.content?.parts ?? []).map((part: { text?: string }) => part.text ?? '').join('');
    return {
      text, model,
      inputTokens: Number(body?.usageMetadata?.promptTokenCount ?? 0),
      outputTokens: Number(body?.usageMetadata?.candidatesTokenCount ?? 0) + Number(body?.usageMetadata?.thoughtsTokenCount ?? 0),
    };
  }
  throw new Error(busy);
}

/** Gemini's JSON answer to `prompt`, shaped by `schema` (Gemini's OpenAPI-style response schema). */
export async function generateJson<T>(prompt: string, schema: object, { maxOutputTokens = 16_000, ...options }: { maxOutputTokens?: number } & GeminiOptions = {}): Promise<T> {
  const { apiKey, models } = resolve(options, 'Add GOOGLE_API_KEY (a free Google AI Studio key) to import websites.');
  const answer = await generate({
    parts: [{ text: prompt }], timeout: 180_000,
    config: { temperature: options.temperature ?? 0.1, maxOutputTokens, responseMimeType: 'application/json', responseSchema: schema },
  }, apiKey, models, 'Gemini free-tier limit reached — wait a minute and try again.');
  try { return JSON.parse(answer.text) as T; }
  catch { throw new Error('Gemini returned an incomplete answer — try again, or import fewer pages.'); }
}

/** One short reply from Gemini for a prompt plus an image. */
export async function describeImage(prompt: string, image: { bytes: Buffer; type: string }, options: GeminiOptions = {}) {
  const { apiKey, models } = resolve(options, 'Add GOOGLE_API_KEY (a free Google AI Studio key) to suggest captions.');
  const answer = await generate({
    parts: [{ text: prompt }, { inline_data: { mime_type: image.type, data: image.bytes.toString('base64') } }], timeout: 30_000,
    config: { temperature: options.temperature ?? 0.3, maxOutputTokens: 120 },
  }, apiKey, models, 'Gemini free-tier limit reached — try again in a minute.');
  const text = answer.text.trim();
  if (!text) throw new Error('Gemini did not describe this photo — write the caption yourself.');
  return text.replace(/^["'\s]+|["'\s]+$/g, '');
}

/** Plain text answer for the AI assistant (and the "Test" button), with the tokens it used. */
export async function generateText(
  { system, prompt, images = [], maxOutputTokens = 1_000, ...options }:
  { system?: string; prompt: string; images?: { bytes: Buffer; type: string }[]; maxOutputTokens?: number } & GeminiOptions,
) {
  const { apiKey, models } = resolve(options, 'Add GOOGLE_API_KEY (a free Google AI Studio key), or your own key in AI Agents.');
  const answer = await generate({
    parts: [{ text: prompt }, ...images.map(image => ({ inline_data: { mime_type: image.type, data: image.bytes.toString('base64') } }))],
    system, timeout: 60_000,
    config: { temperature: options.temperature ?? 0.4, maxOutputTokens },
  }, apiKey, models, 'The AI is busy right now (rate limit) — try again in a minute.');
  return { text: answer.text.trim(), inputTokens: answer.inputTokens, outputTokens: answer.outputTokens, model: answer.model };
}

/** Neutral ChatMessage[] -> Gemini's own `contents` wire shape. Gemini has no per-call id of its
 * own (unlike OpenAI): a `tool` message's result is matched back to the model purely by function
 * name, so the synthesized `toolCallId` in our neutral shape is simply ignored here. */
function toGeminiContents(messages: ChatMessage[]): Record<string, unknown>[] {
  return messages.map(message => {
    if (message.role === 'user') return { role: 'user', parts: [{ text: message.content }] };
    if (message.role === 'tool') {
      let response: unknown;
      try { response = JSON.parse(message.content); } catch { response = { result: message.content }; }
      return { role: 'user', parts: [{ functionResponse: { name: message.toolName, response } }] };
    }
    const parts: Record<string, unknown>[] = [];
    if (message.content) parts.push({ text: message.content });
    for (const call of message.toolCalls ?? []) parts.push({ functionCall: { name: call.name, args: call.args } });
    return { role: 'model', parts };
  });
}

/** One step of a tool-calling conversation: the model answers in text, or asks for tools. */
export async function generateWithTools(
  { messages, tools, system, maxOutputTokens = 2_000, ...options }:
  { messages: ChatMessage[]; tools: FunctionDeclaration[]; system?: string; maxOutputTokens?: number } & LlmOptions,
): Promise<ToolStepResult> {
  const { apiKey, models } = resolve(options, 'Add GOOGLE_API_KEY (a free Google AI Studio key), or your own key in AI Agents.');
  for (const model of models) {
    const response = await fetchWithRetry(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: toGeminiContents(messages),
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        tools: { functionDeclarations: tools },
        generationConfig: { temperature: options.temperature ?? 0.3, maxOutputTokens },
      }),
      signal: AbortSignal.timeout(60_000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429 || response.status === 503) continue;
      throw new Error(body?.error?.message ?? `Gemini returned HTTP ${response.status}`);
    }
    const parts = (body?.candidates?.[0]?.content?.parts ?? []) as { text?: string; functionCall?: { name?: unknown; args?: unknown } }[];
    const text = parts.map(part => part.text ?? '').join('');
    const toolCalls: ToolCall[] = parts
      .filter(part => part.functionCall && typeof part.functionCall.name === 'string')
      .map((part, index) => ({ id: `${part.functionCall!.name}-${index}`, name: String(part.functionCall!.name), args: (part.functionCall!.args ?? {}) as Record<string, unknown> }));
    return {
      text, toolCalls, model,
      inputTokens: Number(body?.usageMetadata?.promptTokenCount ?? 0),
      outputTokens: Number(body?.usageMetadata?.candidatesTokenCount ?? 0) + Number(body?.usageMetadata?.thoughtsTokenCount ?? 0),
    };
  }
  throw new Error('The AI is busy right now (rate limit) — try again in a minute.');
}

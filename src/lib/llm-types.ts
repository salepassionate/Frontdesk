// Server-only. Shapes shared by every LLM provider adapter (gemini.ts, llm-openai.ts) and the
// dispatcher that picks between them (llm.ts) — provider-neutral so a caller (e.g. the owner
// copilot's tool loop) never has to know which provider answered.

export type LlmProvider = 'gemini' | 'openai';

export type LlmOptions = {
  provider?: LlmProvider;
  apiKey?: string;
  /** OpenAI-compatible only: the endpoint to call (OpenAI itself, or Groq/DeepSeek/Together/a
   * local Ollama — anything speaking the same chat-completions shape). Ignored for Gemini. */
  baseUrl?: string;
  /** Primary model first, then the ones to try when it is busy (429 / 503). */
  models?: string[];
  /** 0 (precise) … 1 (creative). */
  temperature?: number | null;
};

export type ToolCall = { id: string; name: string; args: Record<string, unknown> };
export type FunctionDeclaration = { name: string; description: string; parameters: Record<string, unknown> };

/** One turn of a tool-calling conversation. `tool` messages report a prior toolCall's result,
 * matched back by `toolCallId` (synthesized for Gemini, which doesn't have its own call ids). */
export type ChatMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; toolCallId: string; toolName: string; content: string };

export type ToolStepResult = { text: string; toolCalls: ToolCall[]; model: string; inputTokens: number; outputTokens: number };

// Server-only. The provider-agnostic entry point the rest of the app should import from — picks
// between gemini.ts and llm-openai.ts by the business's chosen provider (src/lib/ai-settings.ts).
// Both adapters implement the same functions; this file is just the dispatch.

import * as gemini from './gemini';
import * as openai from './llm-openai';
import type { ChatMessage, FunctionDeclaration, LlmOptions } from './llm-types';

export type { ChatMessage, FunctionDeclaration, LlmOptions, LlmProvider, ToolCall, ToolStepResult } from './llm-types';

const adapterFor = (options: LlmOptions) => (options.provider === 'openai' ? openai : gemini);

export async function generateJson<T>(prompt: string, schema: object, options: { maxOutputTokens?: number } & LlmOptions = {}): Promise<T> {
  return adapterFor(options).generateJson<T>(prompt, schema, options);
}

export async function describeImage(prompt: string, image: { bytes: Buffer; type: string }, options: LlmOptions = {}) {
  return adapterFor(options).describeImage(prompt, image, options);
}

export async function generateText(
  args: { system?: string; prompt: string; images?: { bytes: Buffer; type: string }[]; maxOutputTokens?: number } & LlmOptions,
) {
  return adapterFor(args).generateText(args);
}

export async function generateWithTools(
  args: { messages: ChatMessage[]; tools: FunctionDeclaration[]; system?: string; maxOutputTokens?: number } & LlmOptions,
) {
  return adapterFor(args).generateWithTools(args);
}

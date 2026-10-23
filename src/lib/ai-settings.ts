import { decryptSecret } from './crypto';
import { query } from './db';
import { DEFAULT_MODEL } from './gemini';

// Server-only. Which key, models and creativity the AI uses for a business
// (db/configurable.sql section 6): the shop's own settings first, then the
// platform's (system_settings), then the environment.

export const BOT_SETTING_BOUNDS = {
  history_turns: { min: 4, max: 40, label: 'Messages the AI remembers' },
  max_results: { min: 1, max: 6, label: 'Products shown per answer' },
  max_quantity: { min: 1, max: 50, label: 'Most of one item per order' },
  max_album: { min: 1, max: 10, label: 'Photos sent per answer' },
  memory_after: { min: 5, max: 300, label: 'Seconds before the AI summarizes a chat' },
  assist_per_day: { min: 10, max: 2000, label: 'AI assistant uses per day' },
} as const;
export type BotSettingKey = keyof typeof BOT_SETTING_BOUNDS;
export const BOT_SETTING_KEYS = Object.keys(BOT_SETTING_BOUNDS) as BotSettingKey[];

export const HARD_BOT_DEFAULTS: Record<BotSettingKey, number> = {
  history_turns: 16, max_results: 3, max_quantity: 10, max_album: 6, memory_after: 20, assist_per_day: 200,
};
export const HARD_FALLBACKS = ['gemini-3.1-flash-lite', 'gemini-flash-latest'];

export async function platformSetting<T>(key: string): Promise<T | null> {
  const [row] = await query<{ value: T }>('select value from system_settings where key = $1', [key]);
  return row?.value ?? null;
}

const strings = (value: unknown) => Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '') : [];

/** Platform values for the bot_settings keys, with hard defaults for anything missing or out of range. */
export async function botDefaults(): Promise<Record<BotSettingKey, number>> {
  const stored = await platformSetting<Record<string, unknown>>('bot.defaults');
  const merged = { ...HARD_BOT_DEFAULTS };
  for (const key of BOT_SETTING_KEYS) {
    const value = Number(stored?.[key]);
    const { min, max } = BOT_SETTING_BOUNDS[key];
    if (Number.isInteger(value) && value >= min && value <= max) merged[key] = value;
  }
  return merged;
}

/** The models offered in the dropdowns (llm.models), always including the platform default. */
export async function offeredModels() {
  const [list, primary] = await Promise.all([platformSetting<unknown>('llm.models'), platformSetting<string>('llm.default_model')]);
  const models = strings(list);
  const first = typeof primary === 'string' && primary ? primary : DEFAULT_MODEL;
  return models.includes(first) ? models : [first, ...models];
}

/** The agent that answers the business's Telegram chats: the chosen one, else the first active agent. */
export async function chatAgent(businessId: string) {
  const [agent] = await query<{ id: string; llm_model: string; llm_fallbacks: string[]; temperature: number | null }>(
    `select a.id, a.llm_model, a.llm_fallbacks, a.temperature::float as temperature
     from agents a join businesses b on b.id = a.business_id
     where a.business_id = $1 and (a.id = b.chat_agent_id or (b.chat_agent_id is null and a.is_active))
     order by (a.id = b.chat_agent_id) desc, a.created_at limit 1`,
    [businessId],
  );
  return agent ?? null;
}

/** Key, models ([primary, ...fallbacks]) and creativity for the business's AI calls. */
export async function aiSettings(businessId: string) {
  const [[business], agent, defaultModel, fallbackModels] = await Promise.all([
    query<{ ai_api_key: string }>('select ai_api_key from businesses where id = $1', [businessId]),
    chatAgent(businessId),
    platformSetting<string>('llm.default_model'),
    platformSetting<unknown>('llm.fallback_models'),
  ]);
  let apiKey = '';
  try { apiKey = decryptSecret(business?.ai_api_key ?? ''); } catch { apiKey = ''; }
  const primary = agent?.llm_model || (typeof defaultModel === 'string' && defaultModel) || process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const platformFallbacks = strings(fallbackModels);
  const fallbacks = agent?.llm_fallbacks.length ? agent.llm_fallbacks : platformFallbacks.length ? platformFallbacks : HARD_FALLBACKS;
  return {
    apiKey: apiKey || process.env.GOOGLE_API_KEY?.trim() || '',
    models: [...new Set([primary, ...fallbacks])],
    temperature: agent?.temperature ?? null,
  };
}

/** Everything the admin System page edits: the platform's models and bot defaults. */
export async function platformAiSettings() {
  const [model, fallbacks, models, defaults] = await Promise.all([
    platformSetting<string>('llm.default_model'), platformSetting<unknown>('llm.fallback_models'),
    platformSetting<unknown>('llm.models'), botDefaults(),
  ]);
  return {
    default_model: typeof model === 'string' && model ? model : DEFAULT_MODEL,
    fallback_models: strings(fallbacks), models: strings(models), bot_defaults: defaults, bounds: BOT_SETTING_BOUNDS,
  };
}

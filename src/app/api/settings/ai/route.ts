import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { BOT_SETTING_BOUNDS, BOT_SETTING_KEYS, botDefaults, offeredModels } from '@/lib/ai-settings';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { query } from '@/lib/db';
import type { LlmProvider } from '@/lib/llm-types';

// Settings › AI: the shop's own AI key (write-only), which provider it's for, which agent
// answers on Telegram, and the bot's tuning (db/configurable.sql section 6).

const UUID = /^[0-9a-f-]{36}$/i;
const PROVIDERS: LlmProvider[] = ['gemini', 'openai'];

type Row = { ai_api_key: string; ai_provider: string; ai_base_url: string; chat_agent_id: string | null; bot_settings: Record<string, number> };

async function load(businessId: string) {
  const [row] = await query<Row>('select ai_api_key, ai_provider, ai_base_url, chat_agent_id, bot_settings from businesses where id = $1', [businessId]);
  let hint = '';
  try { hint = decryptSecret(row.ai_api_key).slice(-4); } catch { hint = ''; }
  const [defaults, models] = await Promise.all([botDefaults(), offeredModels()]);
  const bot: Record<string, number> = {};
  for (const key of BOT_SETTING_KEYS) if (Number.isInteger(row.bot_settings?.[key])) bot[key] = row.bot_settings[key];
  // The key itself never leaves the server.
  return {
    has_key: Boolean(row.ai_api_key), key_hint: hint, provider: row.ai_provider, base_url: row.ai_base_url,
    chat_agent_id: row.chat_agent_id, bot_settings: bot, defaults, bounds: BOT_SETTING_BOUNDS, models,
  };
}

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok(await load(business.id));
  } catch (error) { return fail(error); }
}

export async function PATCH(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);

    let key: string | null = null; // null keeps the stored key
    if (body.ai_api_key !== undefined) {
      const raw = String(body.ai_api_key ?? '').trim();
      if (raw && !/^[A-Za-z0-9_.-]{20,200}$/.test(raw)) throw new HttpError(400, 'That does not look like an API key. Copy the whole key from your provider.');
      key = encryptSecret(raw);
    }

    let provider: string | null = null; // null keeps the stored provider
    if (body.ai_provider !== undefined) {
      const value = String(body.ai_provider ?? '');
      if (!PROVIDERS.includes(value as LlmProvider)) throw new HttpError(400, `Provider must be one of: ${PROVIDERS.join(', ')}.`);
      provider = value;
    }

    let baseUrl: string | null = null; // null keeps the stored base URL
    if (body.ai_base_url !== undefined) {
      const raw = String(body.ai_base_url ?? '').trim();
      if (raw && !/^https?:\/\/.+/.test(raw)) throw new HttpError(400, 'Enter a full URL, e.g. https://api.groq.com/openai/v1');
      baseUrl = raw;
    }

    let agentId: string | null | undefined; // undefined keeps it, null = the first active agent
    if (body.chat_agent_id !== undefined) {
      if (body.chat_agent_id === null || body.chat_agent_id === '') agentId = null;
      else {
        const id = String(body.chat_agent_id);
        if (!UUID.test(id)) throw new HttpError(400, 'Choose one of your agents.');
        const [agent] = await query('select id from agents where id = $1 and business_id = $2', [id, business.id]);
        if (!agent) throw new HttpError(400, 'Choose one of your agents.');
        agentId = id;
      }
    }

    let settings: Record<string, number> | null = null;
    if (body.bot_settings !== undefined) {
      if (!body.bot_settings || typeof body.bot_settings !== 'object' || Array.isArray(body.bot_settings)) throw new HttpError(400, 'Invalid advanced settings.');
      const given = body.bot_settings as Record<string, unknown>;
      settings = {};
      for (const name of Object.keys(given)) {
        if (!(BOT_SETTING_KEYS as string[]).includes(name)) throw new HttpError(400, `Unknown setting "${name}".`);
        // An empty value goes back to the platform's default.
        if (given[name] === null || given[name] === '') continue;
        const { min, max, label } = BOT_SETTING_BOUNDS[name as keyof typeof BOT_SETTING_BOUNDS];
        const value = Number(given[name]);
        if (!Number.isInteger(value) || value < min || value > max) throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`);
        settings[name] = value;
      }
    }

    await query(
      `update businesses set ai_api_key = coalesce($2, ai_api_key), ai_provider = coalesce($3, ai_provider),
         ai_base_url = coalesce($4, ai_base_url),
         chat_agent_id = case when $5::boolean then $6::uuid else chat_agent_id end,
         bot_settings = coalesce($7::jsonb, bot_settings), updated_at = now()
       where id = $1`,
      [business.id, key, provider, baseUrl, agentId !== undefined, agentId ?? null, settings === null ? null : JSON.stringify(settings)],
    );
    return ok(await load(business.id));
  } catch (error) { return fail(error); }
}

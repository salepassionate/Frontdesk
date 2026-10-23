import { HttpError, fail, ok, readJson, requireAdmin } from '@/lib/api-server';
import { BOT_SETTING_BOUNDS, BOT_SETTING_KEYS, platformAiSettings } from '@/lib/ai-settings';
import { transaction } from '@/lib/db';

// Admin › System: the platform's AI models and bot defaults (system_settings).
// Shops can override the models per agent and the bot values in their own settings.

const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/;

function modelList(value: unknown, label: string, max: number) {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} must be a list.`);
  const names = [...new Set(value.map(entry => String(entry ?? '').trim()).filter(Boolean))];
  if (names.length > max) throw new HttpError(400, `${label}: at most ${max} models.`);
  const bad = names.find(name => !MODEL_NAME.test(name));
  if (bad) throw new HttpError(400, `${label}: "${bad}" does not look like a model name.`);
  return names;
}

export async function GET() {
  try {
    await requireAdmin();
    return ok(await platformAiSettings());
  } catch (error) { return fail(error); }
}

export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const body = await readJson(request);
    const writes: [string, unknown][] = [];

    if (body.default_model !== undefined) {
      const model = String(body.default_model ?? '').trim();
      if (!MODEL_NAME.test(model)) throw new HttpError(400, 'Enter the default model, e.g. gemini-3.5-flash-lite.');
      writes.push(['llm.default_model', model]);
    }
    if (body.fallback_models !== undefined) writes.push(['llm.fallback_models', modelList(body.fallback_models, 'Fallback models', 5)]);
    if (body.models !== undefined) {
      const models = modelList(body.models, 'Models offered to shops', 30);
      if (!models.length) throw new HttpError(400, 'Offer at least one model.');
      writes.push(['llm.models', models]);
    }
    if (body.bot_defaults !== undefined) {
      const given = body.bot_defaults as Record<string, unknown> | null;
      if (!given || typeof given !== 'object' || Array.isArray(given)) throw new HttpError(400, 'Invalid bot defaults.');
      const defaults: Record<string, number> = {};
      for (const key of BOT_SETTING_KEYS) {
        const { min, max, label } = BOT_SETTING_BOUNDS[key];
        const value = Number(given[key]);
        if (given[key] === '' || given[key] === null || given[key] === undefined || !Number.isInteger(value) || value < min || value > max) {
          throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`);
        }
        defaults[key] = value;
      }
      writes.push(['bot.defaults', defaults]);
    }

    await transaction(async client => {
      for (const [key, value] of writes) {
        await client.query(
          `insert into system_settings (key, value) values ($1, $2::jsonb)
           on conflict (key) do update set value = excluded.value, updated_at = now()`,
          [key, JSON.stringify(value)],
        );
      }
    });
    return ok(await platformAiSettings());
  } catch (error) { return fail(error); }
}

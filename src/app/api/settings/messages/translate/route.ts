import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { aiSettings } from '@/lib/ai-settings';
import { query, transaction } from '@/lib/db';
import { generateJson } from '@/lib/llm';
import { placeholders } from '@/lib/message-text';

// "Translate with AI" (Settings › Bot messages): translates the platform's English texts into
// one of the shop's languages with the shop's AI settings and stores them as the shop's own
// rows, flagged ai_generated. Texts the owner wrote by hand are never touched.

const CHUNK = 40;
const SCHEMA = {
  type: 'ARRAY',
  items: { type: 'OBJECT', properties: { key: { type: 'STRING' }, text: { type: 'STRING' } }, required: ['key', 'text'] },
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every(name => b.includes(name));

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const lang = String((await readJson(request)).lang ?? '');
    if (lang === 'am' || lang === 'en') throw new HttpError(400, 'Amharic and English already have built-in texts.');
    const [settings] = await query<{ languages: string[] }>('select languages from businesses where id = $1', [business.id]);
    if (!settings.languages.includes(lang)) throw new HttpError(400, 'Add this language to your bot first.');
    const [language] = await query<{ name: string; native_name: string }>('select name, native_name from languages where code = $1', [lang]);
    if (!language) throw new HttpError(400, 'Unknown language.');

    const ai = await aiSettings(business.id);
    if (!ai.apiKey) throw new HttpError(400, 'No AI key is set up. Add your own key in AI Agents › Model & key, or ask the platform admin.');

    // English defaults, minus the keys the owner already wrote by hand in this language.
    const source = await query<{ key: string; text: string }>(
      `select d.key, d.text from bot_messages d
       where d.business_id is null and d.lang = 'en'
         and not exists (select 1 from bot_messages o where o.business_id = $1 and o.key = d.key and o.lang = $2 and not o.ai_generated)
       order by d.key`,
      [business.id, lang],
    );
    if (!source.length) return ok({ translated: 0, skipped: 0, kept: 0 });

    const translated: { key: string; text: string }[] = [];
    let skipped = 0;
    for (let start = 0; start < source.length; start += CHUNK) {
      const chunk = source.slice(start, start + CHUNK);
      const prompt = `Translate these chat messages of an online shop's Telegram bot from English into ${language.name} (${language.native_name}). `
        + 'They are spoken by a friendly shop assistant to buyers, or to the shop team. Keep every {placeholder} exactly as written (same names, same braces), '
        + 'keep emojis, line breaks and punctuation style, and do not translate placeholder names. Keep button texts short. '
        + 'For the key stop_words translate the comma-separated words people use to ask to stop messages, and also keep "stop". '
        + 'Return a JSON array of {key, text}, one per message, with the same keys.\n\n'
        + JSON.stringify(chunk.map(row => ({ key: row.key, text: row.text })));
      const answer = await generateJson<{ key: string; text: string }[]>(prompt, SCHEMA, {
        provider: ai.provider, apiKey: ai.apiKey, baseUrl: ai.baseUrl, models: ai.models, temperature: Math.min(ai.temperature ?? 0.2, 0.3),
      });
      for (const row of chunk) {
        const text = answer.find(entry => entry?.key === row.key)?.text?.trim();
        // A translation that lost or invented a placeholder would break the message: keep the default instead.
        if (!text || text.length > 2000 || !sameSet(placeholders(text), placeholders(row.text))) { skipped += 1; continue; }
        translated.push({ key: row.key, text });
      }
    }

    await transaction(async client => {
      for (const row of translated) {
        await client.query(
          `insert into bot_messages (business_id, key, lang, text, ai_generated) values ($1, $2, $3, $4, true)
           on conflict (business_id, key, lang) where business_id is not null
           do update set text = excluded.text, ai_generated = true, updated_at = now()
           where bot_messages.ai_generated`,
          [business.id, row.key, lang, row.text],
        );
      }
    });
    return ok({ translated: translated.length, skipped });
  } catch (error) { return fail(error); }
}

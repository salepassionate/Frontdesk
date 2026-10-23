import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { listBotMessages } from '@/lib/bot-messages';
import { query } from '@/lib/db';
import { listLanguages } from '@/lib/languages';
import { placeholders, unknownPlaceholders } from '@/lib/message-text';

// Settings › Bot messages (db/configurable.sql section 5): the platform's default texts
// with this shop's own wording per language. Owner and managers.

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [[settings], languages, messages] = await Promise.all([
      query<{ languages: string[]; chat_language: string; owner_language: string; currency: string; currency_names: Record<string, string> }>(
        'select languages, chat_language, owner_language, currency, currency_names from businesses where id = $1', [business.id]),
      listLanguages(),
      listBotMessages(business.id),
    ]);
    return ok({ ...settings, available: languages, messages });
  } catch (error) { return fail(error); }
}

/** Saves the shop's text for one key and language; null or empty goes back to the platform default. */
export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const key = String(body.key ?? '');
    const lang = String(body.lang ?? '');
    const [{ languages }] = await query<{ languages: string[] }>('select languages from businesses where id = $1', [business.id]);
    if (!languages.includes(lang)) throw new HttpError(400, 'Choose one of the languages your bot offers.');
    const defaults = await query<{ lang: string; text: string }>(
      'select lang, text from bot_messages where business_id is null and key = $1', [key],
    );
    if (!defaults.length) throw new HttpError(404, 'Unknown message.');

    const text = body.text === null || body.text === undefined ? '' : String(body.text).trim();
    if (!text) {
      await query('delete from bot_messages where business_id = $1 and key = $2 and lang = $3', [business.id, key, lang]);
      return ok({ key, lang, text: null });
    }
    if (text.length > 2000) throw new HttpError(400, 'Keep this message to 2000 characters or fewer.');
    // A text may only use the placeholders of the default (in this language, else English).
    const base = defaults.find(row => row.lang === lang)?.text ?? defaults.find(row => row.lang === 'en')?.text ?? defaults[0].text;
    const allowed = [...new Set([...placeholders(base), ...placeholders(defaults.find(row => row.lang === 'en')?.text ?? '')])];
    const unknown = unknownPlaceholders(text, allowed.map(name => `{${name}}`).join(' '));
    if (unknown.length) {
      throw new HttpError(400, `${unknown.map(name => `{${name}}`).join(', ')} cannot be used in this message. You can use: ${allowed.length ? allowed.map(name => `{${name}}`).join(', ') : 'no placeholders'}.`);
    }
    await query(
      `insert into bot_messages (business_id, key, lang, text, ai_generated) values ($1, $2, $3, $4, false)
       on conflict (business_id, key, lang) where business_id is not null
       do update set text = excluded.text, ai_generated = false, updated_at = now()`,
      [business.id, key, lang, text],
    );
    return ok({ key, lang, text });
  } catch (error) { return fail(error); }
}

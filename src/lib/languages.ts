import { HttpError } from './api-server';
import { query } from './db';

// Server-only. The languages a shop's bot offers (businesses.languages, from the
// platform's `languages` table), the buyers' and owner's language, and how the
// currency reads in each language (db/configurable.sql section 5).

export const MAX_LANGUAGES = 6;

export async function listLanguages() {
  return query<{ code: string; name: string; native_name: string; script: string }>('select code, name, native_name, script from languages order by name');
}

/**
 * Validates the language fields of a settings save (languages, chat_language, owner_language,
 * currency_names; each optional) against the business's resulting list. Throws on bad input;
 * `save()` writes languages and currency names (chat/owner language are written by the caller).
 */
export async function parseLanguageSettings(businessId: string, body: Record<string, unknown>, chatLanguage: string | null, ownerLanguage: string | null) {
  const [current] = await query<{ languages: string[] }>('select languages from businesses where id = $1', [businessId]);
  const known = new Set((await listLanguages()).map(language => language.code));

  let languages: string[] | null = null;
  if (body.languages !== undefined) {
    if (!Array.isArray(body.languages)) throw new HttpError(400, 'Choose the languages your bot offers.');
    languages = [...new Set(body.languages.map(code => String(code)))];
    if (!languages.length) throw new HttpError(400, 'Choose at least one language.');
    if (languages.length > MAX_LANGUAGES) throw new HttpError(400, `Choose at most ${MAX_LANGUAGES} languages.`);
    if (languages.some(code => !known.has(code))) throw new HttpError(400, 'Choose languages from the list.');
  }
  const offered = languages ?? current?.languages ?? [];
  if (chatLanguage && !offered.includes(chatLanguage)) throw new HttpError(400, "Choose the buyers' language from the languages your bot offers.");
  if (ownerLanguage && !offered.includes(ownerLanguage)) throw new HttpError(400, 'Choose the alerts language from the languages your bot offers.');

  let names: Record<string, string> | null = null;
  if (body.currency_names !== undefined) {
    const given = body.currency_names as Record<string, unknown> | null;
    if (!given || typeof given !== 'object' || Array.isArray(given)) throw new HttpError(400, 'Invalid currency names.');
    names = {};
    for (const [code, value] of Object.entries(given)) {
      if (!known.has(code)) throw new HttpError(400, 'Currency names: unknown language.');
      const name = String(value ?? '').trim();
      if (name.length > 20) throw new HttpError(400, 'Currency names must be 20 characters or fewer.');
      if (name) names[code] = name;
    }
  }

  return {
    save: async () => {
      if (languages === null && names === null) return;
      await query(
        `update businesses set languages = coalesce($2::text[], languages), currency_names = coalesce($3::jsonb, currency_names), updated_at = now() where id = $1`,
        [businessId, languages, names === null ? null : JSON.stringify(names)],
      );
    },
  };
}

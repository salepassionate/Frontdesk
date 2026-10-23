import { query } from './db';
import { fillMessage } from './message-text';

// Server-only. The texts the bot (and the dashboard, when it messages a buyer) writes
// itself, per language (db/configurable.sql section 5): a business row replaces the
// platform default (business_id null) for that shop.

/**
 * A message in the buyer's language: the shop's own text, else the platform default,
 * else English, else `fallback` (for keys not loaded yet). {placeholders} come from vars.
 */
export async function botMessage(
  businessId: string, key: string, lang: string | null | undefined, vars: Record<string, string | number> = {}, fallback = '',
) {
  const wanted = lang || 'en';
  const rows = await query<{ business_id: string | null; lang: string; text: string }>(
    `select business_id, lang, text from bot_messages
     where key = $2 and lang in ($3, 'en') and (business_id = $1 or business_id is null)`,
    [businessId, key, wanted],
  );
  const find = (own: boolean, code: string) => rows.find(row => (row.business_id !== null) === own && row.lang === code)?.text;
  const text = find(true, wanted) ?? find(false, wanted) ?? find(true, 'en') ?? find(false, 'en') ?? fallback;
  return fillMessage(text, vars);
}

export type MessageRow = {
  key: string;
  /** Platform default text per language. */
  defaults: Record<string, string>;
  /** The shop's own text per language. */
  overrides: Record<string, { text: string; ai_generated: boolean }>;
};

/** Every message key with the platform defaults and this shop's overrides (Settings › Bot messages). */
export async function listBotMessages(businessId: string) {
  const rows = await query<{ business_id: string | null; key: string; lang: string; text: string; ai_generated: boolean }>(
    `select business_id, key, lang, text, ai_generated from bot_messages where business_id = $1 or business_id is null order by key`, [businessId],
  );
  const byKey = new Map<string, MessageRow>();
  for (const row of rows) {
    // A key that only has a shop row (no platform default) is not editable here.
    const entry = byKey.get(row.key) ?? { key: row.key, defaults: {}, overrides: {} };
    if (row.business_id === null) entry.defaults[row.lang] = row.text;
    else entry.overrides[row.lang] = { text: row.text, ai_generated: row.ai_generated };
    byKey.set(row.key, entry);
  }
  return [...byKey.values()].filter(entry => Object.keys(entry.defaults).length);
}

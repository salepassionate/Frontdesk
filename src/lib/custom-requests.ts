import { HttpError } from './api-server';
import { botMessage } from './bot-messages';
import { query } from './db';
import { messageOrderChat } from './telegram';
import { formatPrice } from './utils';

// Server-only. Custom blends module (db/modules.sql): the AI collects a buyer's
// custom blend request in the chat; the team quotes it from Orders and the buyer
// gets the quote on Telegram.

export const CUSTOM_REQUEST_STATUSES = ['new', 'quoted', 'accepted', 'declined', 'done'] as const;

export const CUSTOM_REQUEST_COLUMNS = `id, chat_id is not null as has_chat, customer_name, customer_phone, description, size, budget, status,
  quote_price::float as quote_price, team_note, created_at, updated_at`;

export async function listCustomRequests(businessId: string) {
  return query(
    `select ${CUSTOM_REQUEST_COLUMNS} from custom_requests where business_id = $1 order by created_at desc limit 500`, [businessId],
  );
}

// Key `custom_quote` (db/configurable.sql bot_messages): until the platform default rows exist, these inline texts are used.
const QUOTE_FALLBACK: Record<string, string> = {
  en: 'Hi {name}! Your custom blend: {price}{detail} Reply here to confirm or ask anything.',
  am: 'ሰላም {name}! የእርስዎ ልዩ ቅልቅል ሽቶ ዋጋ: {price}{detail} ለማረጋገጥ ወይም ለመጠየቅ እዚህ ይመልሱልኝ።',
};

async function quoteText(businessId: string, lang: string, name: string, price: string, note: string) {
  const stop = lang === 'am' ? '።' : '.';
  const detail = note ? ` — ${note}${/[.!?።]$/.test(note) ? '' : stop}` : stop;
  const text = await botMessage(businessId, 'custom_quote', lang, { name, price, detail }, QUOTE_FALLBACK[lang] ?? QUOTE_FALLBACK.en);
  // No name on the request: "Hi !" reads "Hi!".
  return name ? text : text.replace(/ +!/, '!');
}

/**
 * Quote a request ({ quote_price, team_note } → status 'quoted', buyer told on Telegram)
 * or move it on ({ status: 'accepted' | 'declined' | 'done' }). A failed Telegram
 * message never undoes the save: `warning` reports it.
 */
export async function updateCustomRequest(businessId: string, id: string, body: Record<string, unknown>) {
  const quoting = body.quote_price !== undefined;
  let price: number | null = null;
  let note: string | null = null;
  let status: string;
  if (quoting) {
    price = Number(body.quote_price);
    if (body.quote_price === null || body.quote_price === '' || !Number.isFinite(price) || price < 0 || price > 100_000_000) {
      throw new HttpError(400, 'Enter the quote price.');
    }
    price = Math.round(price * 100) / 100;
    note = String(body.team_note ?? '').trim();
    if (note.length > 500) throw new HttpError(400, 'Keep the note to 500 characters or fewer.');
    status = 'quoted';
  } else {
    status = String(body.status ?? '');
    if (!['accepted', 'declined', 'done'].includes(status)) throw new HttpError(400, 'Choose accepted, declined or done.');
  }

  const [request] = await query<{ id: string; chat_id: string | null; customer_name: string; lang: string; currency: string }>(
    `update custom_requests r set status = $3, quote_price = coalesce($4, r.quote_price), team_note = coalesce($5, r.team_note), updated_at = now()
     from businesses b
     where r.id = $1 and r.business_id = $2 and b.id = r.business_id
     returning r.id, r.chat_id::text as chat_id, r.customer_name, b.currency,
       coalesce((select c.language from telegram_chats c where c.business_id = r.business_id and c.chat_id = r.chat_id), b.chat_language, b.languages[1]) as lang`,
    [id, businessId, status, price, note],
  );
  if (!request) throw new HttpError(404, 'Request not found.');
  const [saved] = await query(`select ${CUSTOM_REQUEST_COLUMNS} from custom_requests where id = $1`, [id]);
  if (!quoting || !request.chat_id) return { request: saved, notified: false, warning: '' };

  const text = await quoteText(businessId, request.lang, request.customer_name.trim(), formatPrice(price ?? 0, request.currency), note ?? '');
  try {
    const sent = await messageOrderChat(businessId, request.chat_id, text);
    return { request: saved, notified: sent, warning: sent ? '' : 'Your Telegram bot is not connected, so the buyer was not told.' };
  } catch (error) {
    console.error(error);
    return { request: saved, notified: false, warning: 'The buyer could not be told on Telegram. Message them yourself.' };
  }
}

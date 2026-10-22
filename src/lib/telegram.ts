import { HttpError } from './api-server';
import { decryptSecret, encryptSecret } from './crypto';
import { query } from './db';

// Server-only. Each business connects its own Telegram bot (made with
// @BotFather). The website only connects it and sends the team's messages;
// AIReceptionist's telegram worker answers the chats (scripts/telegram_worker.py).

const API = 'https://api.telegram.org';

async function call<T>(token: string, method: string, body: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`${API}/bot${token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => ({}));
  if (!data.ok) throw new HttpError(response.status === 401 || response.status === 404 ? 400 : 502, `Telegram: ${data.description ?? `HTTP ${response.status}`}`);
  return data.result as T;
}

/** Checks the token with Telegram (getMe) and saves it encrypted with the bot's username. */
export async function connectBot(businessId: string, rawToken: string) {
  const token = rawToken.trim();
  if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token)) throw new HttpError(400, 'That does not look like a bot token. Copy the whole token BotFather sent, e.g. 123456789:AA…');
  const me = await call<{ username: string; is_bot: boolean }>(token, 'getMe');
  if (!me.is_bot) throw new HttpError(400, 'That token is not a bot.');
  const [other] = await query<{ name: string }>(
    'select name from businesses where telegram_bot_username = $1 and id <> $2', [me.username, businessId],
  );
  if (other) throw new HttpError(409, 'This bot is already connected to another business.');
  // The worker polls with getUpdates, which Telegram refuses while a webhook is set.
  await call(token, 'deleteWebhook').catch(() => undefined);
  await query('update businesses set telegram_bot_token = $2, telegram_bot_username = $3, updated_at = now() where id = $1',
    [businessId, encryptSecret(token), me.username]);
  return me.username;
}

export async function disconnectBot(businessId: string) {
  await query(`update businesses set telegram_bot_token = '', telegram_bot_username = '', updated_at = now() where id = $1`, [businessId]);
}

/** The sales team writes to a buyer who is linked to the business's bot. */
export async function messageCustomer(businessId: string, customerId: string, text: string) {
  const body = text.trim().slice(0, 4000);
  if (!body) throw new HttpError(400, 'Write a message.');
  const [row] = await query<{ token: string; chat_id: string | null }>(
    `select b.telegram_bot_token as token, c.telegram_chat_id::text as chat_id
     from customers c join businesses b on b.id = c.business_id where c.id = $1 and c.business_id = $2`,
    [customerId, businessId],
  );
  if (!row) throw new HttpError(404, 'Customer not found.');
  if (!row.token) throw new HttpError(400, 'Connect your Telegram bot in Settings first.');
  if (!row.chat_id) throw new HttpError(400, 'This buyer has not chatted with your Telegram bot yet.');
  await call(decryptSecret(row.token), 'sendMessage', { chat_id: row.chat_id, text: body });
  await query(`insert into telegram_messages (business_id, chat_id, role, text) values ($1, $2, 'team', $3)`, [businessId, row.chat_id, body]);
  await query(
    `insert into customer_events (business_id, customer_id, kind, title, detail) values ($1, $2, 'telegram', 'Message sent on Telegram', $3)`,
    [businessId, customerId, body],
  );
}

/**
 * Tells a buyer about their chat order (approved / rejected from the
 * dashboard). Sent as the shop's assistant so the AI sees it in the chat history.
 * Returns false when the business has no bot; throws when Telegram refuses.
 */
export async function messageOrderChat(businessId: string, chatId: string, text: string) {
  const [row] = await query<{ token: string }>('select telegram_bot_token as token from businesses where id = $1', [businessId]);
  if (!row?.token) return false;
  await call(decryptSecret(row.token), 'sendMessage', { chat_id: chatId, text });
  await query(`insert into telegram_messages (business_id, chat_id, role, text) values ($1, $2, 'assistant', $3)`, [businessId, chatId, text]);
  return true;
}

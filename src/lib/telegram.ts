import { HttpError } from './api-server';
import { decryptSecret, encryptSecret } from './crypto';
import { query } from './db';

// Server-only. Each business connects its own Telegram bot (made with
// @BotFather). The website only connects it and sends the team's messages;
// AIReceptionist's telegram worker answers the chats (scripts/telegram_worker.py).

const API = 'https://api.telegram.org';
// Reaching Telegram's own servers sometimes times out at the TCP/TLS level (seen in practice,
// not every network path to api.telegram.org is equally fast) — one retry clears most of these
// before we tell the owner their token is the problem, which it usually isn't.
const MAX_ATTEMPTS = 3;

async function call<T>(token: string, method: string, body: Record<string, unknown> = {}): Promise<T> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${API}/bot${token}/${method}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
      });
    } catch {
      if (attempt === MAX_ATTEMPTS) throw new HttpError(503, "Couldn't reach Telegram just now — check your connection and try again.");
      await new Promise(resolve => setTimeout(resolve, 500 * attempt));
      continue;
    }
    const data = await response.json().catch(() => ({}));
    if (!data.ok) throw new HttpError(response.status === 401 || response.status === 404 ? 400 : 502, `Telegram: ${data.description ?? `HTTP ${response.status}`}`);
    return data.result as T;
  }
  throw new HttpError(503, "Couldn't reach Telegram just now — check your connection and try again.");
}

/** Connection state + basic chat stats for Settings > Telegram and Owner Jarvis - never the token. */
export async function getTelegramStatus(businessId: string) {
  const [biz] = await query<{ telegram_bot_username: string; telegram_bot_token: string }>(
    'select telegram_bot_username, telegram_bot_token from businesses where id = $1',
    [businessId],
  );

  const isConnected = Boolean(biz?.telegram_bot_token);
  const botUsername = biz?.telegram_bot_username || '';

  const [stats] = await query<{
    total_chats: string;
    today_messages: string;
    booked_appointments: string;
    paused_chats: string;
  }>(
    `select
       (select count(*) from telegram_chats where business_id = $1) as total_chats,
       (select count(*) from telegram_messages where business_id = $1 and at >= current_date) as today_messages,
       (select count(*) from appointments where business_id = $1 and source = 'telegram') as booked_appointments,
       (select count(*) from telegram_chats where business_id = $1 and ai_paused_until > now()) as paused_chats`,
    [businessId],
  );

  return {
    isConnected,
    botUsername,
    stats: {
      totalChats: Number(stats?.total_chats ?? 0),
      todayMessages: Number(stats?.today_messages ?? 0),
      bookedAppointments: Number(stats?.booked_appointments ?? 0),
      pausedChats: Number(stats?.paused_chats ?? 0),
    },
  };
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
export async function messageCustomer(businessId: string, customerId: string, text: string, sentBy: string | null = null) {
  const [row] = await query<{ chat_id: string | null }>(
    'select telegram_chat_id::text as chat_id from customers where id = $1 and business_id = $2', [customerId, businessId],
  );
  if (!row) throw new HttpError(404, 'Customer not found.');
  if (!row.chat_id) throw new HttpError(400, 'This buyer has not chatted with your Telegram bot yet.');
  await messageChat(businessId, row.chat_id, text, sentBy, customerId);
}

/**
 * A team member writes in a Telegram chat (Inbox, or a buyer's Pipeline card).
 * Answering takes the chat over: the AI stays quiet for the business's
 * takeover_hours after the last team message (db/staff.sql), unless handed back.
 */
export async function messageChat(businessId: string, chatId: string, text: string, sentBy: string | null, customer: string | null = null) {
  const body = text.trim().slice(0, 4000);
  if (!body) throw new HttpError(400, 'Write a message.');
  const [row] = await query<{ token: string; customer_id: string | null }>(
    `select b.telegram_bot_token as token, c.customer_id
     from businesses b left join telegram_chats c on c.business_id = b.id and c.chat_id = $2 where b.id = $1`,
    [businessId, chatId],
  );
  if (!row?.token) throw new HttpError(400, 'Connect your Telegram bot in Settings first.');
  await call(decryptSecret(row.token), 'sendMessage', { chat_id: chatId, text: body });
  await query(`insert into telegram_messages (business_id, chat_id, role, text, sent_by) values ($1, $2, 'team', $3, $4)`, [businessId, chatId, body, sentBy]);
  if (sentBy) {
    // Someone already handling the chat keeps it; otherwise the sender takes it over.
    await query(
      `update telegram_chats c set
         handled_by = case when c.handled_by is not null and c.ai_paused_until > now() then c.handled_by else $3::uuid end,
         ai_paused_until = now() + make_interval(hours => b.takeover_hours), last_message_at = now()
       from businesses b where b.id = c.business_id and c.business_id = $1 and c.chat_id = $2`,
      [businessId, chatId, sentBy],
    );
  }
  const customerId = customer ?? row.customer_id ?? (await query<{ id: string }>(
    'select id from customers where business_id = $1 and telegram_chat_id = $2', [businessId, chatId],
  ))[0]?.id;
  if (customerId) {
    await query(
      `insert into customer_events (business_id, customer_id, kind, title, detail) values ($1, $2, 'telegram', 'Message sent on Telegram', $3)`,
      [businessId, customerId, body],
    );
  }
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


/**
 * Sends a single photo with an optional caption and inline booking button to a customer on Telegram.
 */
export async function sendPhotoMessage(
  businessId: string,
  chatId: string,
  photoUrl: string,
  caption = '',
  button?: { text: string; data?: string; url?: string },
) {
  const [row] = await query<{ token: string }>('select telegram_bot_token as token from businesses where id = $1', [businessId]);
  if (!row?.token) return false;

  const body: Record<string, unknown> = {
    chat_id: chatId,
    photo: photoUrl,
    caption: caption.slice(0, 1024),
    parse_mode: 'Markdown',
  };

  if (button) {
    body.reply_markup = {
      inline_keyboard: [[
        button.url ? { text: button.text, url: button.url } : { text: button.text, callback_data: button.data || button.text },
      ]],
    };
  }

  await call(decryptSecret(row.token), 'sendPhoto', body);
  return true;
}

/**
 * Sends a photo album (up to 10 photos) to a customer on Telegram using sendMediaGroup.
 */
export async function sendServiceAlbum(
  businessId: string,
  chatId: string,
  photoUrls: string[],
  caption = '',
) {
  const [row] = await query<{ token: string }>('select telegram_bot_token as token from businesses where id = $1', [businessId]);
  if (!row?.token) return false;

  const validUrls = photoUrls.filter(Boolean).slice(0, 10);
  if (!validUrls.length) return false;

  const media = validUrls.map((url, idx) => ({
    type: 'photo',
    media: url,
    caption: idx === 0 ? caption.slice(0, 1024) : undefined,
    parse_mode: 'Markdown',
  }));

  await call(decryptSecret(row.token), 'sendMediaGroup', {
    chat_id: chatId,
    media,
  });
  return true;
}


/**
 * Runs a live diagnostic on the connected bot using Telegram's getMe method.
 */
export async function testBot(businessId: string) {
  const [row] = await query<{ token: string; username: string }>(
    'select telegram_bot_token as token, telegram_bot_username as username from businesses where id = $1',
    [businessId],
  );
  if (!row?.token) throw new HttpError(400, 'No Telegram bot connected yet.');
  const token = decryptSecret(row.token);
  const me = await call<{
    id: number;
    username: string;
    first_name: string;
    is_bot: boolean;
    can_join_groups?: boolean;
    can_read_all_group_messages?: boolean;
    supports_inline_queries?: boolean;
  }>(token, 'getMe');

  return {
    ok: true,
    botId: me.id,
    username: me.username,
    firstName: me.first_name,
    isBot: me.is_bot,
    canJoinGroups: me.can_join_groups ?? false,
    canReadAllGroupMessages: me.can_read_all_group_messages ?? false,
    supportsInlineQueries: me.supports_inline_queries ?? false,
  };
}

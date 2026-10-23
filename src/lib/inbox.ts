import { HttpError } from './api-server';
import { query } from './db';

// Server-only. Inbox: the business's Telegram chats, what the AI and the team
// said, and human takeover (db/staff.sql). While handled_by is set and
// ai_paused_until is in the future the Telegram worker leaves the chat to the team.

export type InboxChat = {
  chat_id: string; first_name: string; username: string; customer_id: string | null; customer_name: string | null;
  customer_phone: string | null; last_message_at: string; last_text: string | null; last_role: string | null; last_at: string | null;
  unread: number; mode: 'ai' | 'team'; handled_by: string | null; handled_by_name: string | null; ai_paused_until: string | null;
  intent: string | null; summary: string | null;
  /** Campaigns with consent (db/campaigns.sql): 'blocked' when the buyer blocked the bot. */
  consent: 'unknown' | 'yes' | 'no' | 'blocked';
};

const CHAT_SELECT = `
  select c.chat_id::text as chat_id, c.first_name, c.username, c.customer_id, cu.name as customer_name, cu.phone as customer_phone,
         c.last_message_at, last.text as last_text, last.role as last_role, last.at as last_at, c.unread,
         case when c.handled_by is not null and c.ai_paused_until > now() then 'team' else 'ai' end as mode,
         case when c.ai_paused_until > now() then c.handled_by end as handled_by,
         case when c.ai_paused_until > now() then h.full_name end as handled_by_name,
         case when c.ai_paused_until > now() then c.ai_paused_until end as ai_paused_until,
         nullif(m.intent, '') as intent, nullif(m.summary, '') as summary,
         case when c.blocked_at is not null then 'blocked' else c.marketing_consent end as consent
  from telegram_chats c
  left join customers cu on cu.id = c.customer_id
  left join users h on h.id = c.handled_by
  left join customer_memories m on m.business_id = c.business_id and m.chat_id = c.chat_id
  left join lateral (
    select t.text, t.role, t.at from telegram_messages t
    where t.business_id = c.business_id and t.chat_id = c.chat_id order by t.at desc, t.id desc limit 1
  ) last on true`;

/** Telegram chat ids are integers (negative for groups); anything else is a bad URL. */
export function chatParam(value: string) {
  if (!/^-?\d{1,20}$/.test(value)) throw new HttpError(400, 'Invalid chat.');
  return value;
}

export function listChats(businessId: string) {
  return query<InboxChat>(`${CHAT_SELECT} where c.business_id = $1 order by c.last_message_at desc limit 100`, [businessId]);
}

export async function findChat(businessId: string, chatId: string) {
  const [chat] = await query<InboxChat>(`${CHAT_SELECT} where c.business_id = $1 and c.chat_id = $2`, [businessId, chatId]);
  if (!chat) throw new HttpError(404, 'Chat not found.');
  return chat;
}

/** The last 200 messages, oldest first; opening the chat marks it read. */
export async function chatThread(businessId: string, chatId: string) {
  const chat = await findChat(businessId, chatId);
  const messages = await query(
    `select * from (
       select t.id::text as id, t.role, t.text, t.at, u.full_name as sent_by_name
       from telegram_messages t left join users u on u.id = t.sent_by
       where t.business_id = $1 and t.chat_id = $2 order by t.at desc, t.id desc limit 200
     ) recent order by at, id::bigint`,
    [businessId, chatId],
  );
  if (chat.unread) await query('update telegram_chats set unread = 0 where business_id = $1 and chat_id = $2', [businessId, chatId]);
  return { chat: { ...chat, unread: 0 }, messages };
}

/** "Take over": the AI pauses for the business's takeover_hours. */
export async function takeOver(businessId: string, chatId: string, userId: string) {
  const rows = await query(
    `update telegram_chats c set handled_by = $3, ai_paused_until = now() + make_interval(hours => b.takeover_hours)
     from businesses b where b.id = c.business_id and c.business_id = $1 and c.chat_id = $2 returning c.chat_id`,
    [businessId, chatId, userId],
  );
  if (!rows.length) throw new HttpError(404, 'Chat not found.');
}

/** "Hand back to AI": the AI answers the next customer message. */
export async function release(businessId: string, chatId: string) {
  const rows = await query(
    'update telegram_chats set handled_by = null, ai_paused_until = null where business_id = $1 and chat_id = $2 returning chat_id',
    [businessId, chatId],
  );
  if (!rows.length) throw new HttpError(404, 'Chat not found.');
}

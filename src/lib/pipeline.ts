import { HttpError } from './api-server';
import { query, sourcedTransaction, transaction } from './db';
import { FOLLOW_UP_DAYS } from './journey';
import { effectiveStages } from './stages';
import { cleanSource } from './traffic';

// Server-only. The Pipeline page: buyers (customers) of one business with
// their stage, timeline and follow-ups (db/journey.sql keeps them current).

export type PipelineCustomer = {
  id: string; name: string; phone: string; email: string; source: string; stage: string; interest: string;
  notes: string; next_follow_up: string | null; last_activity_at: string; created_at: string; needs_follow_up: boolean;
  telegram_linked: boolean;
  /** Marketing consent of their Telegram chat (db/campaigns.sql); null without one. */
  consent: 'unknown' | 'yes' | 'no' | 'blocked' | null;
};

const COLUMNS = `id, name, phone, email::text as email, source, stage, interest, notes,
  to_char(next_follow_up, 'YYYY-MM-DD') as next_follow_up, last_activity_at, created_at, telegram_chat_id is not null as telegram_linked,
  (select case when t.blocked_at is not null then 'blocked' else t.marketing_consent end from telegram_chats t
   where t.business_id = customers.business_id and t.chat_id = customers.telegram_chat_id) as consent,
  (stage in (select s.key from business_stages(customers.business_id) s where s.kind = 'open' and s.sort_order <
      coalesce((select min(x.sort_order) from business_stages(customers.business_id) x
                where x.on_events && array['deposit_paid', 'order_placed', 'order_confirmed']), 1000000))
   and coalesce(next_follow_up <= current_date,
    last_activity_at < now() - make_interval(days => ${FOLLOW_UP_DAYS}))) as needs_follow_up`;

/** The business's effective stages, for the Pipeline columns and the stage select. */
export const listStages = effectiveStages;

export function listCustomers(businessId: string) {
  return query<PipelineCustomer>(`select ${COLUMNS} from customers where business_id = $1 order by last_activity_at desc limit 1000`, [businessId]);
}

export async function customerWithEvents(businessId: string, id: string) {
  const [customer] = await query<PipelineCustomer>(`select ${COLUMNS} from customers where id = $1 and business_id = $2`, [id, businessId]);
  if (!customer) throw new HttpError(404, 'Customer not found.');
  const [events, memories] = await Promise.all([
    query('select id, kind, title, detail, at from customer_events where customer_id = $1 order by at desc limit 200', [id]),
    // What the AI remembers from this buyer's Telegram chat (db/catalog_schema.sql › customer_memories).
    query<CustomerMemory>(
      `select m.profile, m.summary, m.intent, m.intent_counts, m.messages_seen, m.updated_at
       from customer_memories m join customers c on c.business_id = m.business_id and c.telegram_chat_id = m.chat_id
       where c.id = $1 and c.business_id = $2`,
      [id, businessId],
    ),
  ]);
  return { customer, events, memory: memories[0] ?? null };
}

export type CustomerMemory = {
  profile: {
    for_whom?: string; occasions?: string[]; budget_max?: number | string | null; likes?: string[]; dislikes?: string[];
    interested_in?: string[]; rejected?: { product?: string; reason?: string }[]; purchased?: string[]; concerns?: string[];
    personal_notes?: string[];
  };
  summary: string; intent: string; intent_counts: Record<string, number>; messages_seen: number; updated_at: string;
};

/** Makes the AI forget a buyer's Telegram chat profile; it starts learning again from the next message. */
export async function forgetMemory(businessId: string, id: string) {
  const [customer] = await query<{ telegram_chat_id: string | null }>(
    'select telegram_chat_id from customers where id = $1 and business_id = $2', [id, businessId],
  );
  if (!customer) throw new HttpError(404, 'Customer not found.');
  if (customer.telegram_chat_id === null) return;
  await query('delete from customer_memories where business_id = $1 and chat_id = $2', [businessId, customer.telegram_chat_id]);
}

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

function contact(body: Record<string, unknown>) {
  const phone = text(body.phone, 40);
  const email = text(body.email, 254).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (phone && (phone.match(/\d/g) ?? []).length < 9) throw new HttpError(400, 'Enter a full phone number.');
  return { phone, email };
}

/** A buyer the team met by phone, walk-in or referral. Matches an existing card by phone/email. */
export async function addCustomer(businessId: string, body: Record<string, unknown>) {
  const name = text(body.name, 120);
  if (name.length < 2) throw new HttpError(400, 'Enter the customer name.');
  const { phone, email } = contact(body);
  if (!phone && !email) throw new HttpError(400, 'Add a phone number or email so we can recognise them later.');
  const notes = text(body.notes, 2000);
  return sourcedTransaction(cleanSource(body.source) || 'walk_in', async client => {
    const id = (await client.query<{ id: string }>(
      `select journey_touch($1, $2, $3, $4, null, 'created', 'Added by the team', $5, '', null, now(), $6) as id`,
      [businessId, name, phone, email, notes, text(body.interest, 300)],
    )).rows[0].id;
    if (notes) await client.query(`update customers set notes = $2 where id = $1 and notes = ''`, [id, notes]);
    return id;
  });
}

/** Owner edits: details, stage (logged on the timeline) and the next follow-up date. */
export async function updateCustomer(businessId: string, id: string, body: Record<string, unknown>) {
  return transaction(async client => {
    const stages = (await client.query<{ key: string; label: string }>(
      'select key, label from business_stages($1) order by sort_order', [businessId],
    )).rows;
    const labelOf = (key: string) => stages.find(stage => stage.key === key)?.label ?? key;
    const current = (await client.query<{ stage: string }>(
      'select stage from customers where id = $1 and business_id = $2 for update', [id, businessId],
    )).rows[0];
    if (!current) throw new HttpError(404, 'Customer not found.');
    const sets: string[] = [];
    const values: unknown[] = [id];
    const set = (column: string, value: unknown, expression = (param: string) => param) => {
      values.push(value);
      sets.push(`${column} = ${expression(`$${values.length}`)}`);
    };
    if ('name' in body) {
      const name = text(body.name, 120);
      if (name.length < 2) throw new HttpError(400, 'Enter the customer name.');
      set('name', name);
    }
    if ('phone' in body || 'email' in body) {
      const { phone, email } = contact({ phone: body.phone, email: body.email });
      if ('phone' in body) { set('phone', phone); set('phone_key', phone, param => `journey_phone_key(${param})`); }
      if ('email' in body) set('email', email);
    }
    if ('interest' in body) set('interest', text(body.interest, 300));
    if ('notes' in body) set('notes', text(body.notes, 4000));
    if ('source' in body) set('source', cleanSource(body.source));
    if ('next_follow_up' in body) {
      const date = text(body.next_follow_up, 10);
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Pick a follow-up date.');
      set('next_follow_up', date || null, param => `${param}::date`);
    }
    if (body.stage !== undefined) {
      const stage = String(body.stage);
      if (stage !== current.stage && !stages.some(item => item.key === stage)) throw new HttpError(400, 'Unknown stage.');
      if (stage !== current.stage) {
        set('stage', stage);
        await client.query(
          `insert into customer_events (business_id, customer_id, kind, title) values ($1, $2, 'stage', $3)`,
          [businessId, id, `Moved from ${labelOf(current.stage)} to ${labelOf(stage)}`],
        );
      }
    }
    if (!sets.length) return;
    try {
      await client.query(`update customers set ${sets.join(', ')}, updated_at = now() where id = $1`, values);
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new HttpError(409, 'Another customer already has that phone number or email.');
      }
      throw error;
    }
  });
}

export async function addNote(businessId: string, id: string, note: string) {
  const body = note.trim().slice(0, 2000);
  if (!body) throw new HttpError(400, 'Write a note.');
  const rows = await query(
    `with c as (update customers set last_activity_at = now(), updated_at = now() where id = $2 and business_id = $1 returning id)
     insert into customer_events (business_id, customer_id, kind, title, detail)
     select $1, id, 'note', 'Note from the team', $3 from c returning id`,
    [businessId, id, body],
  );
  if (!rows.length) throw new HttpError(404, 'Customer not found.');
}

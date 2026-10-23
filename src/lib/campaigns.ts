import { HttpError } from './api-server';
import { query, transaction } from './db';

// Server-only. Campaigns with consent (db/campaigns.sql): the owner writes a
// message, picks featured products and an audience, and schedules it. The
// Telegram worker (AIReceptionist receptionist/telegram_campaigns.py) sends it to
// campaign_audience() — the dashboard never sends campaign messages itself.

export const AUDIENCES = ['all', 'taste', 'bought'] as const;
export type Audience = (typeof AUDIENCES)[number];

/** Confirmed orders: anything the buyer said yes to that was not thrown away. */
const CONFIRMED = `o.status not in ('draft', 'cancelled', 'rejected') and o.confirmed_at is not null`;

// Per campaign: replied = wrote back within 3 days; ordered = confirmed an order within 7 days.
export const CAMPAIGN_COLUMNS = `c.id, c.name, c.text_en, c.text_am, c.item_ids, c.audience, c.status, c.scheduled_at, c.sent_at, c.created_at,
  coalesce((select json_agg(json_build_object('id', i.id, 'title', i.title) order by array_position(c.item_ids, i.id))
            from catalog_items i where i.business_id = c.business_id and i.id = any(c.item_ids)), '[]') as items,
  (select count(*)::int from marketing_messages m where m.kind = 'campaign' and m.ref_id = c.id and m.status = 'sent') as sent,
  (select count(*)::int from marketing_messages m where m.kind = 'campaign' and m.ref_id = c.id and m.status <> 'sent') as failed,
  (select count(distinct m.chat_id)::int from marketing_messages m
   where m.kind = 'campaign' and m.ref_id = c.id and m.status = 'sent' and exists (
     select 1 from telegram_messages t where t.business_id = c.business_id and t.chat_id = m.chat_id and t.role = 'user'
       and t.at > m.sent_at and t.at <= m.sent_at + interval '3 days')) as replied,
  (select count(distinct o.id)::int from marketing_messages m
   join sales_orders o on o.business_id = c.business_id and o.telegram_chat_id = m.chat_id
   where m.kind = 'campaign' and m.ref_id = c.id and m.status = 'sent' and ${CONFIRMED}
     and o.confirmed_at > m.sent_at and o.confirmed_at <= m.sent_at + interval '7 days') as ordered`;

export function listCampaigns(businessId: string) {
  return query(`select ${CAMPAIGN_COLUMNS} from campaigns c where c.business_id = $1 order by c.created_at desc limit 200`, [businessId]);
}

export async function findCampaign(businessId: string, id: string) {
  const [campaign] = await query(`select ${CAMPAIGN_COLUMNS} from campaigns c where c.id = $1 and c.business_id = $2`, [id, businessId]);
  if (!campaign) throw new HttpError(404, 'Campaign not found.');
  return campaign;
}

/** The KPI cards at the top of the Campaigns page. */
export async function campaignKpis(businessId: string) {
  const [row] = await query<{ subscribers: number; opted_out: number; sent_30d: number; orders_30d: number }>(
    `select
       (select count(*)::int from telegram_chats where business_id = $1 and marketing_consent = 'yes' and blocked_at is null) as subscribers,
       (select count(*)::int from telegram_chats where business_id = $1 and marketing_consent = 'no') as opted_out,
       (select count(*)::int from marketing_messages where business_id = $1 and status = 'sent' and sent_at > now() - interval '30 days') as sent_30d,
       (select count(*)::int from sales_orders o
        where o.business_id = $1 and ${CONFIRMED} and o.confirmed_at > now() - interval '30 days' and exists (
          select 1 from marketing_messages m where m.business_id = $1 and m.chat_id = o.telegram_chat_id and m.status = 'sent'
            and m.sent_at < o.confirmed_at and m.sent_at >= o.confirmed_at - interval '7 days')) as orders_30d`,
    [businessId],
  );
  return row;
}

export type CampaignInput = { name: string; text_en: string; text_am: string; item_ids: string[]; audience: Audience };
export type CampaignSchedule = { status: 'draft' | 'scheduled'; scheduled_at: string | null };

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_TEXT = 1500;
const MAX_ITEMS = 10;

function audience(value: unknown): Audience {
  if (!AUDIENCES.includes(value as Audience)) throw new HttpError(400, 'Choose who gets this campaign.');
  return value as Audience;
}

/** Featured products: at most 10, all from this business's catalog, in the chosen order. */
export async function parseItemIds(businessId: string, value: unknown) {
  const raw = Array.isArray(value) ? value : [];
  const itemIds = [...new Set(raw.map(String))];
  if (itemIds.length > MAX_ITEMS) throw new HttpError(400, `Feature at most ${MAX_ITEMS} products.`);
  if (itemIds.some(id => !UUID.test(id))) throw new HttpError(400, 'Choose products from your catalog.');
  if (itemIds.length) {
    const [{ count }] = await query<{ count: number }>(
      'select count(*)::int as count from catalog_items where business_id = $1 and id = any($2::uuid[])', [businessId, itemIds],
    );
    if (count !== itemIds.length) throw new HttpError(400, 'Choose products from your catalog.');
  }
  return itemIds;
}

/** Validates a create/edit payload; `current` fills fields a partial edit leaves out. */
export async function parseCampaign(businessId: string, body: Record<string, unknown>, current?: CampaignInput): Promise<CampaignInput> {
  const merged = { ...current, ...body };
  const name = String(merged.name ?? '').trim();
  if (!name) throw new HttpError(400, 'Give the campaign a name, e.g. Meskel collection.');
  if (name.length > 80) throw new HttpError(400, 'Keep the name to 80 characters or fewer.');
  const textEn = String(merged.text_en ?? '').trim();
  const textAm = String(merged.text_am ?? '').trim();
  if (!textEn && !textAm) throw new HttpError(400, 'Write the message in English, Amharic or both.');
  if (textEn.length > MAX_TEXT || textAm.length > MAX_TEXT) throw new HttpError(400, `Keep each message to ${MAX_TEXT} characters or fewer.`);
  const chosen = audience(merged.audience ?? 'all');
  const itemIds = await parseItemIds(businessId, merged.item_ids);
  if (chosen !== 'all' && !itemIds.length) {
    throw new HttpError(400, chosen === 'taste' ? 'Feature at least one product to reach buyers with matching taste.' : 'Feature at least one product to reach buyers who bought it.');
  }
  return { name, text_en: textEn, text_am: textAm, item_ids: itemIds, audience: chosen };
}

/** "Save draft", "Send now" (scheduled_at empty) or "Schedule" for a time up to 90 days ahead. */
export function parseSchedule(body: Record<string, unknown>): CampaignSchedule {
  if (body.status === 'draft' || body.status === undefined) return { status: 'draft', scheduled_at: null };
  if (body.status !== 'scheduled') throw new HttpError(400, 'Save it as a draft or schedule it.');
  if (!body.scheduled_at) return { status: 'scheduled', scheduled_at: new Date().toISOString() };
  const at = new Date(String(body.scheduled_at));
  if (Number.isNaN(at.getTime())) throw new HttpError(400, 'Enter a valid date and time.');
  if (at.getTime() < Date.now() - 5 * 60_000) throw new HttpError(400, 'That time has passed. Choose a later time, or Send now.');
  if (at.getTime() > Date.now() + 90 * 86_400_000) throw new HttpError(400, 'Schedule it at most 90 days ahead.');
  return { status: 'scheduled', scheduled_at: at.toISOString() };
}

const EDITABLE = ['draft', 'scheduled'];

export async function createCampaign(businessId: string, userId: string, input: CampaignInput, schedule: CampaignSchedule) {
  const [{ id }] = await query<{ id: string }>(
    `insert into campaigns (business_id, name, text_en, text_am, item_ids, audience, status, scheduled_at, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [businessId, input.name, input.text_en, input.text_am, input.item_ids, input.audience, schedule.status, schedule.scheduled_at, userId],
  );
  return findCampaign(businessId, id);
}

/** Only drafts and campaigns the worker has not picked up yet can change. */
export async function updateCampaign(businessId: string, id: string, body: Record<string, unknown>) {
  await transaction(async client => {
    const current = (await client.query<CampaignInput & { status: string }>(
      'select name, text_en, text_am, item_ids, audience, status from campaigns where id = $1 and business_id = $2 for update', [id, businessId],
    )).rows[0];
    if (!current) throw new HttpError(404, 'Campaign not found.');
    if (!EDITABLE.includes(current.status)) throw new HttpError(409, `This campaign is ${current.status}, so it can't be edited.`);
    const input = await parseCampaign(businessId, body, current);
    const schedule = parseSchedule(body);
    await client.query(
      `update campaigns set name = $3, text_en = $4, text_am = $5, item_ids = $6, audience = $7, status = $8, scheduled_at = $9
       where id = $1 and business_id = $2`,
      [id, businessId, input.name, input.text_en, input.text_am, input.item_ids, input.audience, schedule.status, schedule.scheduled_at],
    );
  });
  return findCampaign(businessId, id);
}

export async function cancelCampaign(businessId: string, id: string) {
  await transaction(async client => {
    const current = (await client.query<{ status: string }>(
      'select status from campaigns where id = $1 and business_id = $2 for update', [id, businessId],
    )).rows[0];
    if (!current) throw new HttpError(404, 'Campaign not found.');
    if (current.status !== 'scheduled') throw new HttpError(409, `This campaign is ${current.status}, so it can't be cancelled.`);
    await client.query(`update campaigns set status = 'cancelled' where id = $1`, [id]);
  });
  return findCampaign(businessId, id);
}

/** Drafts and cancelled campaigns only; sent ones stay for their numbers. */
export async function deleteCampaign(businessId: string, id: string) {
  await transaction(async client => {
    const current = (await client.query<{ status: string }>(
      'select status from campaigns where id = $1 and business_id = $2 for update', [id, businessId],
    )).rows[0];
    if (!current) throw new HttpError(404, 'Campaign not found.');
    if (!['draft', 'cancelled'].includes(current.status)) {
      throw new HttpError(409, current.status === 'scheduled' ? 'Cancel the campaign first, then delete it.' : `This campaign is ${current.status}, so it can't be deleted.`);
    }
    await client.query('delete from campaigns where id = $1', [id]);
  });
}

/**
 * "Will reach N people": campaign_audience() for a campaign that is never stored —
 * inserted inside a savepoint, counted, and rolled back.
 */
export async function previewAudience(businessId: string, body: Record<string, unknown>) {
  const chosen = audience(body.audience ?? 'all');
  const itemIds = await parseItemIds(businessId, body.item_ids);
  if (chosen !== 'all' && !itemIds.length) return 0;
  return transaction(async client => {
    await client.query('savepoint preview');
    try {
      const { rows: [{ id }] } = await client.query<{ id: string }>(
        `insert into campaigns (business_id, name, text_en, item_ids, audience) values ($1, 'preview', 'preview', $2, $3) returning id`,
        [businessId, itemIds, chosen],
      );
      const { rows: [{ count }] } = await client.query<{ count: number }>('select count(*)::int as count from campaign_audience($1)', [id]);
      return count;
    } finally {
      await client.query('rollback to savepoint preview');
    }
  });
}

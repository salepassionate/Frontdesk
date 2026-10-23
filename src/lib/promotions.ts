import { HttpError } from './api-server';
import { query } from './db';

// Server-only. Promotions (db/sales_rules.sql): percent off chosen products (or
// everything) between two dates, optionally from a minimum quantity. Prices with a
// promotion always come from sales_variant_price(), never from here.

export const PROMOTION_COLUMNS = `id, name, percent::float as percent, item_ids, min_quantity, starts_at, ends_at, is_active, created_at,
  case when not is_active then 'paused' when starts_at > now() then 'scheduled'
       when ends_at is not null and ends_at <= now() then 'ended' else 'running' end as status`;

export type PromotionInput = {
  name: string; percent: number; item_ids: string[]; min_quantity: number; starts_at: string; ends_at: string | null;
};

const UUID = /^[0-9a-f-]{36}$/i;

function date(value: unknown, label: string) {
  const parsed = new Date(String(value));
  if (!value || Number.isNaN(parsed.getTime())) throw new HttpError(400, `Enter a valid ${label}.`);
  return parsed.toISOString();
}

/** Validates a create/edit payload; `current` fills fields a partial edit leaves out. */
export async function parsePromotion(businessId: string, body: Record<string, unknown>, current?: PromotionInput): Promise<PromotionInput> {
  const merged = { ...current, ...body };
  const name = String(merged.name ?? '').trim();
  if (!name) throw new HttpError(400, 'Give the promotion a name, e.g. Holiday sale.');
  if (name.length > 80) throw new HttpError(400, 'Keep the name to 80 characters or fewer.');
  const percent = Number(merged.percent);
  if (!Number.isFinite(percent) || percent <= 0 || percent > 90) throw new HttpError(400, 'Percent off must be more than 0 and at most 90.');
  const minQuantity = Number(merged.min_quantity ?? 1);
  if (!Number.isInteger(minQuantity) || minQuantity < 1 || minQuantity > 100) throw new HttpError(400, '"From quantity" must be a whole number from 1 to 100.');
  const startsAt = merged.starts_at ? date(merged.starts_at, 'start date') : new Date().toISOString();
  const endsAt = merged.ends_at ? date(merged.ends_at, 'end date') : null;
  if (endsAt && endsAt <= startsAt) throw new HttpError(400, 'The end date must be after the start date.');

  const raw = Array.isArray(merged.item_ids) ? merged.item_ids : [];
  const itemIds = [...new Set(raw.map(String))];
  if (itemIds.length > 500) throw new HttpError(400, 'Choose at most 500 products.');
  if (itemIds.some(id => !UUID.test(id))) throw new HttpError(400, 'Choose products from your catalog.');
  if (itemIds.length) {
    const [{ count }] = await query<{ count: number }>(
      'select count(*)::int as count from catalog_items where business_id = $1 and id = any($2::uuid[])', [businessId, itemIds],
    );
    if (count !== itemIds.length) throw new HttpError(400, 'Choose products from your catalog.');
  }
  return { name, percent: Math.round(percent * 100) / 100, item_ids: itemIds, min_quantity: minQuantity, starts_at: startsAt, ends_at: endsAt };
}

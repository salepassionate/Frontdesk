import { HttpError } from './api-server';
import { query, transaction } from './db';
import { cleanImageList } from './uploads';
import { PRICE_TYPES } from './validators';
import { MAX_PRICE_TIERS, VARIANT_UNITS, type VariantUnit } from '@/constants/shop-modules';

// Server-only. Catalog item validation shared by create, edit and Excel import.

export const ITEM_TYPES = ['service', 'product', 'listing'] as const;
export const ITEM_STATUSES = ['active', 'inactive', 'sold', 'completed'] as const;
/** What the shop wants to push (db/sales_rules.sql); the AI mentions it only when the product fits. */
export const ITEM_HIGHLIGHTS = ['', 'bestseller', 'new', 'staff_pick', 'clearance'] as const;

export const ITEM_COLUMNS = `id, item_type, title, description, category, price::float as price, price_max::float as price_max,
  price_type, status, visible_to_ai, is_featured, storefront_enabled, images, photo_captions, features, details, agent_id,
  deposit_amount::float as deposit_amount, address, city, state, zip, highlight, created_at, updated_at`;

export type ItemInput = {
  item_type: string; title: string; description: string; category: string; price: number; price_max: number | null;
  price_type: string; status: string; visible_to_ai: boolean; is_featured: boolean; storefront_enabled: boolean;
  images: string[]; photo_captions: Record<string, string>; features: string[]; details: { key: string; value: string }[];
  agent_id: string | null; deposit_amount: number | null; address: string; city: string; state: string; zip: string;
  highlight: string;
};

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

function money(value: unknown, label: string): number | null {
  if (value === null || value === undefined || value === '') return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) throw new HttpError(400, `${label} must be a positive number.`);
  return Math.round(amount * 100) / 100;
}

function bool(value: unknown, fallback: boolean) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lowered = value.trim().toLowerCase();
    if (['true', 'yes', '1'].includes(lowered)) return true;
    if (['false', 'no', '0'].includes(lowered)) return false;
  }
  return fallback;
}

/** Validates a create/edit/import payload into a complete item. */
export function parseItem(body: Record<string, unknown>): ItemInput {
  const title = text(body.title, 160);
  if (!title) throw new HttpError(400, 'Title is required.');
  const itemType = text(body.item_type, 20).toLowerCase() || 'service';
  if (!(ITEM_TYPES as readonly string[]).includes(itemType)) throw new HttpError(400, `Item type must be one of: ${ITEM_TYPES.join(', ')}.`);
  const status = text(body.status, 20).toLowerCase() || 'active';
  if (!(ITEM_STATUSES as readonly string[]).includes(status)) throw new HttpError(400, `Status must be one of: ${ITEM_STATUSES.join(', ')}.`);
  const priceType = text(body.price_type, 20).toLowerCase() || 'fixed';
  if (!(PRICE_TYPES as readonly string[]).includes(priceType)) throw new HttpError(400, `Price type must be one of: ${PRICE_TYPES.join(', ')}.`);
  const price = money(body.price, 'Price') ?? 0;
  const priceMax = priceType === 'range' ? money(body.price_max, 'Maximum price') : null;
  if (priceMax !== null && priceMax < price) throw new HttpError(400, 'Maximum price must be at least the price.');

  const features = (Array.isArray(body.features) ? body.features : String(body.features ?? '').split(';'))
    .map(feature => text(feature, 60)).filter(Boolean);
  const details = Array.isArray(body.details)
    ? body.details.map(row => ({ key: text((row as { key?: unknown }).key, 60), value: text((row as { value?: unknown }).value, 200) }))
      .filter(row => row.key).slice(0, 40)
    : [];
  const images = cleanImageList(body.images);
  // Captions are keyed by photo URL so reordering photos keeps them; captions of removed photos are dropped.
  const rawCaptions = body.photo_captions && typeof body.photo_captions === 'object' ? body.photo_captions as Record<string, unknown> : {};
  const photoCaptions = Object.fromEntries(images.map(url => [url, text(rawCaptions[url], 300)]).filter(([, caption]) => caption));
  const highlight = text(body.highlight, 20).toLowerCase();
  if (!(ITEM_HIGHLIGHTS as readonly string[]).includes(highlight)) {
    throw new HttpError(400, 'Highlight must be none, bestseller, new, staff_pick or clearance.');
  }
  const agentId = typeof body.agent_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.agent_id) ? body.agent_id : null;

  return {
    item_type: itemType, title, description: text(body.description, 4000), category: text(body.category, 80),
    price, price_max: priceMax, price_type: priceType, status,
    visible_to_ai: bool(body.visible_to_ai, true), is_featured: bool(body.is_featured, false),
    storefront_enabled: bool(body.storefront_enabled, true),
    images, photo_captions: photoCaptions, features: [...new Set(features)].slice(0, 30), details, agent_id: agentId,
    deposit_amount: money(body.deposit_amount, 'Deposit') || null,
    address: text(body.address, 200), city: text(body.city, 80), state: text(body.state, 40), zip: text(body.zip, 20), highlight,
  };
}

/** Column list + values for insert/update, in a fixed order. */
export function itemValues(item: ItemInput) {
  return [
    item.item_type, item.title, item.description, item.category, item.price, item.price_max, item.price_type, item.status,
    item.visible_to_ai, item.is_featured, item.storefront_enabled, item.images, JSON.stringify(item.photo_captions), item.features, JSON.stringify(item.details),
    item.agent_id, item.deposit_amount, item.address, item.city, item.state, item.zip, item.highlight,
  ];
}

export const ITEM_FIELDS = `item_type, title, description, category, price, price_max, price_type, status, visible_to_ai,
  is_featured, storefront_enabled, images, photo_captions, features, details, agent_id, deposit_amount, address, city, state, zip, highlight`;

/** The item's agent must be one of the business's own agents. */
export async function assertOwnAgent(businessId: string, agentId: string | null) {
  if (!agentId) return;
  const rows = await query('select id from agents where id = $1 and business_id = $2', [agentId, businessId]);
  if (!rows.length) throw new HttpError(400, 'Choose one of your AI agents.');
}

// Sizes with their own price and stock (db/sales.sql). The AI sells an item
// with sizes only through them; the item's own price is the "from" price.
// Shop modules (db/modules.sql): a size can be sold per ml / tola / gram (price and
// stock per unit, min/max per order line) and marked as a sample.
export const VARIANT_COLUMNS = `id, label, sku, price::float as price, stock, is_active, sort_order, unit, min_quantity, max_quantity, is_sample,
  (select count(*)::int from catalog_variant_tiers t where t.variant_id = catalog_variants.id) as tier_count`;

export type VariantInput = {
  label: string; sku: string; price: number; stock: number; is_active: boolean;
  unit: VariantUnit; min_quantity: number; max_quantity: number; is_sample: boolean;
};

/** Validates a size; `current` fills fields a partial edit leaves out. */
export function parseVariant(body: Record<string, unknown>, current?: VariantInput): VariantInput {
  const merged = { ...current, ...body };
  const label = text(merged.label, 60);
  if (!label) throw new HttpError(400, 'Enter a size, e.g. 100 ml EDP.');
  const price = money(merged.price, 'Price');
  if (price === null) throw new HttpError(400, 'Enter a price.');
  const stock = Number(merged.stock ?? 0);
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) throw new HttpError(400, 'Stock must be a whole number, 0 or more.');
  const unit = text(merged.unit, 10).toLowerCase() || 'bottle';
  if (!(VARIANT_UNITS as readonly string[]).includes(unit)) throw new HttpError(400, 'Sold by must be bottle, ml, tola or gram.');
  // One order line holds at most 1000 (db/modules.sql › sales_order_items).
  const minQuantity = Number(merged.min_quantity ?? 1);
  const maxQuantity = Number(merged.max_quantity ?? 10);
  if (!Number.isInteger(minQuantity) || minQuantity < 1 || minQuantity > 1000) throw new HttpError(400, 'Minimum per order must be a whole number from 1 to 1000.');
  if (!Number.isInteger(maxQuantity) || maxQuantity < 1 || maxQuantity > 1000) throw new HttpError(400, 'Maximum per order must be a whole number from 1 to 1000.');
  if (maxQuantity < minQuantity) throw new HttpError(400, 'Maximum per order must be at least the minimum.');
  return {
    label, sku: text(merged.sku, 60), price, stock, is_active: bool(merged.is_active, true),
    unit: unit as VariantUnit, min_quantity: minQuantity, max_quantity: maxQuantity, is_sample: bool(merged.is_sample, false),
  };
}

/** Wholesale prices of a size (db/modules.sql › catalog_variant_tiers): replace-all list, cheaper from bigger quantities. */
export function parseTiers(value: unknown, variantPrice: number): { min_quantity: number; price: number }[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'Send the list of wholesale prices.');
  if (value.length > MAX_PRICE_TIERS) throw new HttpError(400, `Add at most ${MAX_PRICE_TIERS} wholesale prices per size.`);
  const tiers = value.map(row => {
    const entry = (row ?? {}) as { min_quantity?: unknown; price?: unknown };
    const minQuantity = Number(entry.min_quantity);
    if (!Number.isInteger(minQuantity) || minQuantity < 2 || minQuantity > 1000) throw new HttpError(400, '"From quantity" must be a whole number from 2 to 1000.');
    const price = money(entry.price, 'Wholesale price');
    if (price === null) throw new HttpError(400, 'Enter a price for each wholesale row.');
    if (price >= variantPrice) throw new HttpError(400, 'A wholesale price must be lower than the size price.');
    return { min_quantity: minQuantity, price };
  }).sort((a, b) => a.min_quantity - b.min_quantity);
  for (let index = 1; index < tiers.length; index++) {
    if (tiers[index].min_quantity === tiers[index - 1].min_quantity) throw new HttpError(400, 'Each wholesale row needs a different quantity.');
    if (tiers[index].price >= tiers[index - 1].price) throw new HttpError(400, 'Bigger quantities must have lower prices.');
  }
  return tiers;
}

/** 404 unless the item is the business's own. */
export async function assertOwnItem(businessId: string, itemId: string) {
  const rows = await query('select id from catalog_items where id = $1 and business_id = $2', [itemId, businessId]);
  if (!rows.length) throw new HttpError(404, 'Item not found.');
}

/** Same validate-then-insert logic as POST /api/catalog. */
export async function createCatalogItem(businessId: string, body: Record<string, unknown>) {
  const item = parseItem(body);
  await assertOwnAgent(businessId, item.agent_id);
  const placeholders = itemValues(item).map((_, index) => `$${index + 2}`).join(', ');
  const [created] = await query(
    `insert into catalog_items (business_id, ${ITEM_FIELDS}) values ($1, ${placeholders}) returning ${ITEM_COLUMNS}`,
    [businessId, ...itemValues(item)],
  );
  return created;
}

/** Same validate-then-insert logic as POST /api/catalog/[id]/variants - a size for an item that
 * already exists. `opts.note` lets a non-dashboard caller attribute the initial-stock audit row. */
export async function createCatalogVariant(
  businessId: string,
  itemId: string,
  body: Record<string, unknown>,
  opts: { note?: string } = {},
) {
  await assertOwnItem(businessId, itemId);
  const variant = parseVariant(body);
  return transaction(async client => {
    const row = (await client.query(
      `insert into catalog_variants (business_id, item_id, label, sku, price, stock, is_active, unit, min_quantity, max_quantity, is_sample, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
         (select coalesce(max(sort_order) + 1, 0) from catalog_variants where item_id = $2))
       returning ${VARIANT_COLUMNS}`,
      [businessId, itemId, variant.label, variant.sku, variant.price, variant.stock, variant.is_active,
        variant.unit, variant.min_quantity, variant.max_quantity, variant.is_sample],
    )).rows[0];
    if (variant.stock > 0) {
      await client.query(
        `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, 'restock', $4)`,
        [businessId, row.id, variant.stock, opts.note ?? 'Dashboard'],
      );
    }
    return row;
  });
}

/**
 * Edits one size (same validate-then-write logic as PATCH /api/catalog/[id]/variants/[variantId]):
 * `patch` only needs the fields actually changing, merged onto the current row by parseVariant().
 * `opts.itemId` keeps the dashboard route's extra "belongs to this item" check; `opts.note` lets a
 * non-dashboard caller (e.g. Owner Jarvis) attribute the stock-change audit row to itself.
 */
export async function updateCatalogVariant(
  businessId: string,
  variantId: string,
  patch: Record<string, unknown>,
  opts: { itemId?: string; note?: string } = {},
) {
  return transaction(async client => {
    const current = (await client.query<VariantInput & { item_id: string }>(
      `select item_id, label, sku, price::float as price, stock, is_active, unit, min_quantity, max_quantity, is_sample
       from catalog_variants where id = $1 and business_id = $2 for update`,
      [variantId, businessId],
    )).rows[0];
    if (!current || (opts.itemId && current.item_id !== opts.itemId)) throw new HttpError(404, 'Size not found.');
    const variant = parseVariant(patch, current);
    const row = (await client.query(
      `update catalog_variants set label = $2, sku = $3, price = $4, stock = $5, is_active = $6,
         unit = $7, min_quantity = $8, max_quantity = $9, is_sample = $10, updated_at = now()
       where id = $1 returning ${VARIANT_COLUMNS}`,
      [variantId, variant.label, variant.sku, variant.price, variant.stock, variant.is_active,
        variant.unit, variant.min_quantity, variant.max_quantity, variant.is_sample],
    )).rows[0];
    // A lower size price can leave wholesale prices that are no longer lower: those tiers go.
    await client.query('delete from catalog_variant_tiers where variant_id = $1 and price >= $2', [variantId, variant.price]);
    const change = variant.stock - current.stock;
    if (change !== 0) {
      await client.query(
        `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, $4, $5)`,
        [businessId, variantId, change, change > 0 ? 'restock' : 'adjustment', opts.note ?? 'Dashboard'],
      );
    }
    return row;
  });
}

/** Catalog items whose title matches `name` - for resolving a product the owner named in words
 * (e.g. Owner Jarvis) rather than picked from a list with a known id. */
export async function resolveCatalogItem(businessId: string, name: string) {
  return query<{ id: string; title: string }>(
    `select id, title from catalog_items where business_id = $1 and title ilike $2 order by created_at desc limit 5`,
    [businessId, `%${name.trim()}%`],
  );
}

// The owner's own suggestions between items (db/catalog_schema.sql › catalog_item_links).
export const LINK_KINDS = ['cheaper', 'similar', 'pairs_with'] as const;

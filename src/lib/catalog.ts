import { HttpError } from './api-server';
import { query } from './db';
import { cleanImageList } from './uploads';
import { PRICE_TYPES } from './validators';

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
export const VARIANT_COLUMNS = 'id, label, sku, price::float as price, stock, is_active, sort_order';

export type VariantInput = { label: string; sku: string; price: number; stock: number; is_active: boolean };

/** Validates a size; `current` fills fields a partial edit leaves out. */
export function parseVariant(body: Record<string, unknown>, current?: VariantInput): VariantInput {
  const merged = { ...current, ...body };
  const label = text(merged.label, 60);
  if (!label) throw new HttpError(400, 'Enter a size, e.g. 100 ml EDP.');
  const price = money(merged.price, 'Price');
  if (price === null) throw new HttpError(400, 'Enter a price.');
  const stock = Number(merged.stock ?? 0);
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) throw new HttpError(400, 'Stock must be a whole number, 0 or more.');
  return { label, sku: text(merged.sku, 60), price, stock, is_active: bool(merged.is_active, true) };
}

/** 404 unless the item is the business's own. */
export async function assertOwnItem(businessId: string, itemId: string) {
  const rows = await query('select id from catalog_items where id = $1 and business_id = $2', [itemId, businessId]);
  if (!rows.length) throw new HttpError(404, 'Item not found.');
}

// The owner's own suggestions between items (db/catalog_schema.sql › catalog_item_links).
export const LINK_KINDS = ['cheaper', 'similar', 'pairs_with'] as const;

import { query } from './db';

// Server-only. Catalog data shown to the public: the marketplace (/catalog),
// a business storefront (/store/{slug}) and item pages (/catalog/{id}).
// Only storefront-enabled items of active businesses are listed.

export type PublicItem = {
  id: string; item_type: 'service' | 'product' | 'listing'; title: string; description: string; category: string;
  price: number; price_max: number | null; price_type: string; status: string; is_featured: boolean;
  images: string[]; features: string[]; details: { key: string; value: string }[]; deposit_amount: number | null;
  city: string; state: string; agent_id: string | null; created_at: string;
  business_id: string; business_name: string; business_slug: string; industry_id: string; currency: string;
  business_city: string; business_state: string; business_phone: string; business_email: string; logo_url: string;
  payments_enabled: boolean; variant_count: number; variant_min_price: number | null;
};

const COLUMNS = `i.id, i.item_type, i.title, i.description, i.category, i.price::float as price, i.price_max::float as price_max,
  i.price_type, i.status, i.is_featured, i.images, i.features, i.details, i.deposit_amount::float as deposit_amount,
  i.city, i.state, i.agent_id, i.created_at, b.id as business_id, b.name as business_name, b.slug as business_slug,
  b.industry_id, b.currency, b.city as business_city, b.state as business_state, b.phone as business_phone,
  b.email as business_email, b.logo_url,
  (b.chapa_secret_key <> '') as payments_enabled,
  coalesce(v.variant_count, 0) as variant_count, v.min_price::float as variant_min_price`;

// Items sold by size (the fragrance/retail model) carry no useful price of their own —
// the public pages show the cheapest active size instead, same rule as catalog import.
const VARIANTS_JOIN = `left join (
  select item_id, count(*) as variant_count, min(price) as min_price
  from catalog_variants where is_active group by item_id
) v on v.item_id = i.id`;

/** Resolves what a public page should actually show: the item's own price, or its cheapest size. */
export function publicDisplayPrice(item: Pick<PublicItem, 'price' | 'price_max' | 'price_type' | 'variant_count' | 'variant_min_price'>) {
  if (!item.variant_count) return { price: item.price, price_max: item.price_max, price_type: item.price_type };
  return {
    price: item.variant_min_price ?? 0,
    price_max: null,
    price_type: item.variant_count > 1 ? 'starting_at' : 'fixed',
  };
}

export type CatalogFilters = {
  search?: string; industry?: string; category?: string; type?: string; min?: number; max?: number; businessId?: string;
};

export async function listPublicItems(filters: CatalogFilters = {}) {
  const where = [`b.is_active`, `i.storefront_enabled`, `i.status = 'active'`];
  const values: unknown[] = [];
  const add = (clause: (n: number) => string, value: unknown) => { values.push(value); where.push(clause(values.length)); };
  if (filters.businessId) add(n => `b.id = $${n}`, filters.businessId);
  if (filters.search) add(n => `(i.title ilike $${n} or i.category ilike $${n} or i.description ilike $${n})`, `%${filters.search}%`);
  if (filters.industry) add(n => `b.industry_id = $${n}`, filters.industry);
  if (filters.category) add(n => `i.category = $${n}`, filters.category);
  if (filters.type) add(n => `i.item_type = $${n}`, filters.type);
  if (filters.min !== undefined) add(n => `i.price >= $${n}`, filters.min);
  if (filters.max !== undefined) add(n => `i.price <= $${n}`, filters.max);
  return query<PublicItem>(
    `select ${COLUMNS} from catalog_items i join businesses b on b.id = i.business_id ${VARIANTS_JOIN}
     where ${where.join(' and ')} order by i.is_featured desc, i.created_at desc limit 300`,
    values,
  );
}

/** One item for its public page; hidden when inactive or the business is off. */
export async function publicItem(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [item] = await query<PublicItem>(
    `select ${COLUMNS} from catalog_items i join businesses b on b.id = i.business_id ${VARIANTS_JOIN}
     where i.id = $1 and b.is_active and i.status <> 'inactive'`,
    [id],
  );
  return item ?? null;
}

export async function publicBusinessBySlug(slug: string) {
  const [business] = await query<{ id: string; name: string; slug: string; industry_id: string; currency: string; logo_url: string; brand: unknown }>(
    'select id, name, slug, industry_id, currency, logo_url, brand from businesses where slug = $1 and is_active', [slug],
  );
  return business ?? null;
}

export async function recordView(itemId: string) {
  await query('insert into catalog_views (item_id) values ($1)', [itemId]);
}

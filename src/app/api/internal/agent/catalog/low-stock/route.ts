import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's get_low_stock_products tool. Authenticated with the shared
// INTERNAL_API_SECRET. An item with no variants (not yet sellable) is excluded rather than
// reported as a false 0 - it's incomplete, not "low stock".

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const threshold = Number(body.threshold) || 5;

    const items = await query<{ title: string; total_stock: number }>(
      `select ci.title, coalesce(sum(v.stock) filter (where v.is_active), 0)::int as total_stock
       from catalog_items ci
       join catalog_variants v on v.item_id = ci.id
       where ci.business_id = $1 and ci.status = 'active'
       group by ci.id, ci.title
       having coalesce(sum(v.stock) filter (where v.is_active), 0) <= $2
       order by total_stock asc
       limit 20`,
      [businessId, threshold],
    );
    return ok({ items });
  } catch (error) { return fail(error); }
}

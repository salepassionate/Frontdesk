import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's get_top_selling_products tool. Authenticated with the shared
// INTERNAL_API_SECRET. Falls back through sales_orders (Telegram chat checkout) -> item_orders
// (storefront) -> active catalog listings, for a business with no sales recorded yet.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const limit = Math.min(Number(body.limit) || 5, 50);

    const sales = await query<{ title: string; units_sold: number; total_revenue: number }>(
      `select soi.title, sum(soi.quantity)::int as units_sold, sum(soi.line_total)::float as total_revenue
       from sales_order_items soi join sales_orders so on so.id = soi.order_id
       where so.business_id = $1 and so.status not in ('cancelled', 'rejected')
       group by soi.title order by units_sold desc limit $2`,
      [businessId, limit],
    );
    if (sales.length) return ok({ source: 'sales_orders', items: sales });

    const itemOrders = await query<{ title: string; orders_count: number; total_revenue: number }>(
      `select ci.title, count(io.id)::int as orders_count, sum(io.purchase_price)::float as total_revenue
       from item_orders io join catalog_items ci on ci.id = io.item_id
       where io.business_id = $1 and io.status not in ('cancelled', 'refunded')
       group by ci.title order by orders_count desc limit $2`,
      [businessId, limit],
    );
    if (itemOrders.length) return ok({ source: 'item_orders', items: itemOrders });

    const catalog = await query<{ id: string; title: string; price: number; category: string }>(
      `select id, title, price::float as price, category
       from catalog_items where business_id = $1 and status = 'active'
       order by is_featured desc, created_at desc limit $2`,
      [businessId, limit],
    );
    return ok({ source: 'catalog_active', items: catalog, note: 'No direct sales recorded yet. Showing active featured catalog listings.' });
  } catch (error) { return fail(error); }
}

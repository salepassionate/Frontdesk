import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Storefront Management (APP_SPEC C6): stats plus the Items, Inquiries,
// Bookings (deposits) and Orders tabs.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const id = business.id;
    const [items, inquiries, bookings, orders, [revenue]] = await Promise.all([
      query(
        `select id, title, category, price::float as price, price_max::float as price_max, price_type, status, images[1] as image,
                storefront_enabled from catalog_items where business_id = $1 order by created_at desc`, [id],
      ),
      query(
        `select q.id, q.client_name, q.client_email::text as client_email, q.client_phone, q.message, q.reply, q.replied_at, q.status,
                q.created_at, q.item_id, i.title as item_title
         from catalog_inquiries q join catalog_items i on i.id = q.item_id where q.business_id = $1 order by q.created_at desc`, [id],
      ),
      query(
        `select d.id, d.client_name, d.client_email::text as client_email, d.client_phone, d.deposit_amount::float as deposit_amount,
                d.stripe_payment_intent_id, d.status, d.notes, d.created_at, d.item_id, i.title as item_title
         from item_bookings d join catalog_items i on i.id = d.item_id where d.business_id = $1 order by d.created_at desc`, [id],
      ),
      query(
        `select o.id, o.order_number, o.buyer_name, o.buyer_email::text as buyer_email, o.purchase_price::float as purchase_price,
                o.payment_status, o.status, o.created_at, coalesce(i.title, 'Deleted item') as item_title
         from item_orders o left join catalog_items i on i.id = o.item_id where o.business_id = $1 order by o.created_at desc`, [id],
      ),
      query<{ total: number }>(
        `select coalesce((select sum(purchase_price) from item_orders where business_id = $1 and payment_status = 'paid'), 0)::float
              + coalesce((select sum(deposit_amount) from item_bookings where business_id = $1 and status <> 'cancelled'), 0)::float as total`,
        [id],
      ),
    ]);
    return ok({
      slug: business.slug,
      currency: business.currency,
      stats: {
        totalItems: items.length,
        activeOnStorefront: items.filter(item => item.storefront_enabled && item.status === 'active').length,
        pendingInquiries: inquiries.filter(inquiry => inquiry.status === 'pending').length,
        revenue: revenue.total,
      },
      items: items.filter(item => item.storefront_enabled),
      inquiries, bookings, orders,
    });
  } catch (error) { return fail(error); }
}

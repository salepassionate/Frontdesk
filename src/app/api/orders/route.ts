import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// Orders page (APP_SPEC C7): purchase orders with their tracking timelines.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const orders = await query<{ id: string }>(
      `select o.id, o.order_number, o.buyer_name, o.buyer_email::text as buyer_email, o.buyer_phone,
              o.purchase_price::float as purchase_price, o.payment_ref, o.payment_status, o.status,
              o.ship_address, o.ship_city, o.ship_state, o.ship_zip, o.ship_country, o.notes, o.created_at,
              coalesce(i.title, 'Deleted item') as item_title, i.images[1] as item_image, i.city as item_city, i.state as item_state
       from item_orders o left join catalog_items i on i.id = o.item_id
       where o.business_id = $1 order by o.created_at desc`,
      [business.id],
    );
    const events = orders.length ? await query<{ order_id: string }>(
      `select id, order_id, type, title, description, location, created_at from order_events
       where order_id = any($1::uuid[]) order by created_at desc`,
      [orders.map(order => order.id)],
    ) : [];
    return ok({
      currency: business.currency,
      orders: orders.map(order => ({ ...order, events: events.filter(event => event.order_id === order.id) })),
    });
  } catch (error) { return fail(error); }
}

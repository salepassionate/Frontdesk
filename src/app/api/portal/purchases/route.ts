import { fail, ok, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// My Purchases (APP_SPEC F1): orders bought with this email, with timelines.
export async function GET() {
  try {
    const user = await requireUser();
    const orders = await query<{ id: string }>(
      `select o.id, o.order_number, o.purchase_price::float as purchase_price, o.payment_status, o.status,
              o.stripe_payment_intent_id, o.created_at, o.item_id, coalesce(i.title, 'Item no longer listed') as title,
              i.category, i.images[1] as image, b.name as business_name, b.phone as business_phone,
              b.email as business_email, b.currency
       from item_orders o join businesses b on b.id = o.business_id left join catalog_items i on i.id = o.item_id
       where o.buyer_email = $1 order by o.created_at desc`,
      [user.email],
    );
    const events = orders.length ? await query<{ order_id: string }>(
      `select id, order_id, type, title, description, location, created_at from order_events
       where order_id = any($1::uuid[]) order by created_at desc`,
      [orders.map(order => order.id)],
    ) : [];
    return ok({ orders: orders.map(order => ({ ...order, events: events.filter(event => event.order_id === order.id) })) });
  } catch (error) { return fail(error); }
}

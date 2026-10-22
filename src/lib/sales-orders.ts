import { HttpError } from './api-server';
import { query, transaction } from './db';
import { messageOrderChat } from './telegram';

// Server-only. Orders the AI prepares in a Telegram chat (db/sales.sql).
// Approve / reject always go through sales_order_review() so the dashboard and
// the owner's Telegram buttons follow the same rules (stock is taken there).

export const SALES_STATUSES = ['awaiting_payment', 'pending_review', 'approved', 'rejected', 'fulfilled', 'cancelled'] as const;

/** Every non-draft order of the business with its lines, screenshots and history, newest first. */
export async function listSalesOrders(businessId: string) {
  const orders = await query<{ id: string }>(
    `select id, order_number, channel, telegram_chat_id is not null as has_chat, status, customer_name, customer_phone,
            delivery_method, delivery_address, delivery_notes, payment_method, subtotal::float as subtotal,
            delivery_fee::float as delivery_fee, total::float as total, currency, review_note, confirmed_at, reviewed_at, created_at
     from sales_orders where business_id = $1 and status <> 'draft' order by created_at desc`,
    [businessId],
  );
  if (!orders.length) return [];
  const ids = [orders.map(order => order.id)];
  const [items, proofs, events] = await Promise.all([
    query<{ order_id: string }>(
      `select id, order_id, title, variant_label, quantity, unit_price::float as unit_price, line_total::float as line_total
       from sales_order_items where order_id = any($1::uuid[]) order by title, variant_label`, ids),
    // file_name stays on the server; the browser gets the gated URL only.
    query<{ order_id: string; id: string; file_name: string; created_at: string }>(
      `select id, order_id, file_name, created_at from payment_proofs where order_id = any($1::uuid[]) order by created_at desc`, ids),
    query<{ order_id: string }>(
      `select id, order_id, kind, title, detail, actor, at from sales_order_events where order_id = any($1::uuid[]) order by at desc, id desc`, ids),
  ]);
  return orders.map(order => ({
    ...order,
    items: items.filter(item => item.order_id === order.id),
    proofs: proofs.filter(proof => proof.order_id === order.id).map(proof => ({
      id: proof.id, created_at: proof.created_at,
      kind: proof.file_name.endsWith('.pdf') ? 'pdf' : 'image', url: `/api/sales-orders/${order.id}/proofs/${proof.id}`,
    })),
    events: events.filter(event => event.order_id === order.id),
  }));
}

/** Turns the RAISE text from sales_order_review() into a user-facing error. */
function reviewError(error: unknown) {
  const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
  if (message === 'order_not_found') return new HttpError(404, 'Order not found.');
  if (message.startsWith('order_not_reviewable:')) {
    return new HttpError(409, `This order is already ${message.split(':')[1].replaceAll('_', ' ')}. Refresh to see it.`);
  }
  if (message.startsWith('out_of_stock:')) {
    return new HttpError(409, `Not enough stock for ${message.slice(13).trim()}. Restock it in Catalog, then approve again.`);
  }
  return error;
}

/** Same words as the Telegram worker (AIReceptionist receptionist/shop_texts.py). */
function buyerReviewText(lang: string, approve: boolean, pickup: boolean, number: string) {
  if (lang === 'am') {
    if (!approve) return `ይቅርታ፣ ትዕዛዝ ${number} ሊጸድቅ አልቻለም። ጉዳዩን ለመፍታት ከቡድናችን አንድ ሰው ያገኝዎታል።`;
    return `🎉 መልካም ዜና! ትዕዛዝ ${number} ጸድቋል። `
      + (pickup ? 'ለመውሰድ ሲዘጋጅ ቡድናችን ያሳውቅዎታል።' : 'ስለ ማድረሻው ቡድናችን ያገኝዎታል።') + ' ስለገዙን እናመሰግናለን!';
  }
  if (!approve) return `Sorry, your order ${number} could not be approved. A team member will contact you to sort it out.`;
  return `🎉 Good news! Your order ${number} has been approved. `
    + (pickup ? 'The team will tell you when it is ready for pickup.' : 'The team will contact you about delivery.')
    + ' Thank you for shopping with us!';
}

/**
 * Approves or rejects a confirmed order, then tells the buyer on Telegram.
 * A failed Telegram message never undoes the review: `notified` reports it.
 */
export async function reviewSalesOrder(businessId: string, orderId: string, approve: boolean, note: string) {
  let status: string;
  try {
    [{ status }] = await query<{ status: string }>(
      `select sales_order_review($1, $2, $3, 'dashboard', $4) as status`, [orderId, businessId, approve, note],
    );
  } catch (error) { throw reviewError(error); }

  // The buyer's chat language (detected by the Telegram worker), else the shop's default.
  const [order] = await query<{ order_number: string; chat_id: string | null; delivery_method: string; lang: string }>(
    `select o.order_number, o.telegram_chat_id::text as chat_id, o.delivery_method,
            coalesce(c.language, b.chat_language) as lang
     from sales_orders o join businesses b on b.id = o.business_id
     left join telegram_chats c on c.business_id = o.business_id and c.chat_id = o.telegram_chat_id
     where o.id = $1 and o.business_id = $2`,
    [orderId, businessId],
  );
  if (!order?.chat_id) return { status, notified: false, warning: '' };
  const text = buyerReviewText(order.lang, approve, order.delivery_method === 'pickup', order.order_number);
  try {
    const sent = await messageOrderChat(businessId, order.chat_id, text);
    return { status, notified: sent, warning: sent ? '' : 'Your Telegram bot is not connected, so the buyer was not told.' };
  } catch (error) {
    console.error(error);
    return { status, notified: false, warning: 'The buyer could not be told on Telegram. Message them yourself.' };
  }
}

// Status changes the team makes after review: from → allowed new statuses.
const MOVES: Record<string, string[]> = {
  awaiting_payment: ['cancelled'], pending_review: ['cancelled'], approved: ['fulfilled', 'cancelled'],
};
const EVENT_TITLES: Record<string, string> = { fulfilled: 'Order fulfilled', cancelled: 'Order cancelled' };

/** "Mark fulfilled" / "Cancel" from the dashboard, with an audit event. */
export async function moveSalesOrder(businessId: string, orderId: string, status: string) {
  if (!EVENT_TITLES[status]) throw new HttpError(400, 'Unknown status.');
  await transaction(async client => {
    const current = (await client.query<{ status: string }>(
      'select status from sales_orders where id = $1 and business_id = $2 for update', [orderId, businessId],
    )).rows[0];
    if (!current || current.status === 'draft') throw new HttpError(404, 'Order not found.');
    if (!MOVES[current.status]?.includes(status)) {
      throw new HttpError(409, `This order is ${current.status.replaceAll('_', ' ')}, so it can't be marked ${status}.`);
    }
    await client.query('update sales_orders set status = $1, updated_at = now() where id = $2', [status, orderId]);
    await client.query(
      `insert into sales_order_events (order_id, kind, title, actor) values ($1, $2, $3, 'dashboard')`,
      [orderId, status, EVENT_TITLES[status]],
    );
  });
}

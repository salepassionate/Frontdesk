import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { depositPaid, orderPlaced } from '@/lib/events';
import { publicItem } from '@/lib/public-catalog';
import { fromMinorUnits, tenantStripe } from '@/lib/stripe';

/**
 * After the Payment Element succeeds the browser posts the PaymentIntent id.
 * The server asks Stripe for its real status (the browser is not trusted),
 * then records the deposit booking or order once — repeated calls return
 * the same record. No webhook needed, so it works on a laptop.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const intentId = String(body.paymentIntentId ?? '');
    if (!/^pi_[A-Za-z0-9]+$/.test(intentId)) throw new HttpError(400, 'Invalid payment.');
    const item = await publicItem(String(body.itemId ?? ''));
    if (!item) throw new HttpError(404, 'Item not found.');
    const tenant = await tenantStripe(item.business_id);
    if (!tenant) throw new HttpError(400, 'Online payments are not set up for this business.');

    const intent = await tenant.stripe.paymentIntents.retrieve(intentId);
    const meta = intent.metadata;
    if (meta.item_id !== item.id || meta.business_id !== item.business_id) throw new HttpError(400, 'This payment is for a different item.');
    if (intent.status !== 'succeeded') throw new HttpError(402, `Payment not completed (${intent.status.replaceAll('_', ' ')}).`);
    const amount = fromMinorUnits(intent.amount_received, intent.currency);

    if (meta.kind === 'deposit') {
      const record = await transaction(async client => {
        const inserted = (await client.query<{ id: string }>(
          `insert into item_bookings (item_id, business_id, client_name, client_email, client_phone, deposit_amount,
             stripe_payment_intent_id, status, notes)
           values ($1, $2, $3, $4, $5, $6, $7, 'confirmed', $8)
           on conflict (stripe_payment_intent_id) where stripe_payment_intent_id <> '' do nothing returning id`,
          [item.id, item.business_id, meta.name, meta.email, meta.phone, amount, intent.id, meta.notes ?? ''],
        )).rows[0];
        if (inserted) {
          await client.query(
            `insert into payments (business_id, kind, amount, currency, stripe_payment_intent_id, payer_email, description)
             values ($1, 'deposit', $2, $3, $4, $5, $6)`,
            [item.business_id, amount, item.currency, intent.id, meta.email, `Deposit for ${item.title}`],
          );
        }
        return inserted;
      });
      if (record) await depositPaid(record.id);
      return ok({ ref: intent.id, kind: 'deposit' });
    }

    const order = await transaction(async client => {
      const inserted = (await client.query<{ id: string }>(
        `insert into item_orders (item_id, business_id, buyer_name, buyer_email, buyer_phone, purchase_price,
           stripe_payment_intent_id, payment_status, status, ship_address, ship_city, ship_state, ship_zip, ship_country, notes)
         values ($1, $2, $3, $4, $5, $6, $7, 'paid', 'confirmed', $8, $9, $10, $11, $12, $13)
         on conflict (stripe_payment_intent_id) do nothing returning id`,
        [item.id, item.business_id, meta.name, meta.email, meta.phone, amount, intent.id,
          meta.ship_address ?? '', meta.ship_city ?? '', meta.ship_state ?? '', meta.ship_zip ?? '', meta.ship_country ?? '', meta.notes ?? ''],
      )).rows[0];
      if (inserted) {
        await client.query(
          `insert into payments (business_id, kind, amount, currency, stripe_payment_intent_id, payer_email, description)
           values ($1, 'order', $2, $3, $4, $5, $6)`,
          [item.business_id, amount, item.currency, intent.id, meta.email, `Order: ${item.title}`],
        );
        await client.query(
          `insert into order_events (order_id, type, title, description) values ($1, 'confirmed', 'Order Placed', 'Payment received — the seller is preparing your order.')`,
          [inserted.id],
        );
      }
      return inserted;
    });
    if (order) await orderPlaced(order.id);
    return ok({ ref: intent.id, kind: 'purchase' });
  } catch (error) { return fail(error); }
}

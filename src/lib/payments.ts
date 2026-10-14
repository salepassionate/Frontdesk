import { randomUUID } from 'node:crypto';
import { HttpError } from './api-server';
import { CHAPA_CURRENCIES, ChapaError, initializeTransaction, platformChapaKey, tenantChapaKey, verifyTransaction } from './chapa';
import { query, transaction } from './db';
import { appUrl } from './email';
import { appointmentPaidOnline, depositPaid, orderPlaced } from './events';
import { activatePlan } from './plans';
import { activateWebsite } from './website-billing';
import { PLANS } from '@/constants';

// Server-only. Every online payment (APP_SPEC Flows 5, 7, 12, 16, 18) runs the
// same way: startCheckout stores what to create once paid and returns Chapa's
// checkout URL; after the customer comes back (or Chapa calls our callback),
// completeCheckout verifies with Chapa and fulfils it exactly once.

export type CheckoutKind = 'deposit' | 'purchase' | 'appointment' | 'plan' | 'website';

type Checkout = {
  tx_ref: string; business_id: string; payee: 'platform' | 'business'; kind: CheckoutKind;
  amount: string; currency: string; details: Record<string, string>; return_path: string; status: 'pending' | 'paid';
};

export async function startCheckout(input: {
  businessId: string; payee: 'platform' | 'business'; kind: CheckoutKind; amount: number; currency: string;
  details: Record<string, string>; returnPath: string;
  customer: { email?: string; name?: string; phone?: string }; title: string; description: string;
}) {
  const currency = input.currency.toUpperCase();
  if (!CHAPA_CURRENCIES.includes(currency)) throw new HttpError(400, `Online payments support ETB and USD only, not ${currency}.`);
  const secretKey = input.payee === 'platform' ? platformChapaKey() : await tenantChapaKey(input.businessId);
  if (!secretKey) throw new HttpError(400, input.payee === 'platform' ? 'Platform payments are not configured.' : 'Online payments are not set up for this business yet.');

  const txRef = `fd-${randomUUID()}`;
  await query(
    `insert into chapa_checkouts (tx_ref, business_id, payee, kind, amount, currency, details, return_path)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [txRef, input.businessId, input.payee, input.kind, input.amount, currency, input.details, input.returnPath],
  );
  const publicUrl = !/\/\/(localhost|127\.|\[::1\])/.test(appUrl());
  try {
    return await initializeTransaction(secretKey, {
      txRef, amount: input.amount, currency, ...input.customer, title: input.title, description: input.description,
      returnUrl: appUrl(`/payments/chapa?tx_ref=${txRef}`),
      // Chapa can only reach the callback when the app is on a public URL.
      callbackUrl: publicUrl ? appUrl('/api/payments/chapa/callback') : undefined,
    });
  } catch (error) {
    if (error instanceof ChapaError) throw new HttpError(400, `Payment could not start: ${error.message}`);
    throw error;
  }
}

export type CheckoutResult = { status: 'paid' | 'pending' | 'failed'; kind: CheckoutKind; returnPath: string; txRef: string };

/** Verify with Chapa and, the first time it reports success, create the booking/order/plan. */
export async function completeCheckout(txRef: string): Promise<CheckoutResult> {
  const [checkout] = await query<Checkout>('select * from chapa_checkouts where tx_ref = $1', [txRef]);
  if (!checkout) throw new HttpError(404, 'Payment not found.');
  const result = (status: CheckoutResult['status']): CheckoutResult => ({ status, kind: checkout.kind, returnPath: checkout.return_path, txRef });
  if (checkout.status === 'paid') return result('paid');

  const secretKey = checkout.payee === 'platform' ? platformChapaKey() : await tenantChapaKey(checkout.business_id);
  if (!secretKey) throw new HttpError(400, 'Online payments are no longer set up for this business.');
  const paid = await verifyTransaction(secretKey, txRef);
  if (paid.status !== 'success') return result(paid.status === 'failed' ? 'failed' : 'pending');
  if (paid.txRef !== txRef || paid.currency.toUpperCase() !== checkout.currency || paid.amount + 0.005 < Number(checkout.amount)) {
    throw new HttpError(400, 'The payment does not match this checkout.');
  }

  const after = await transaction(async client => {
    // Where the buyer came from, for their customer-journey card (db/journey.sql).
    if (checkout.details.traffic_source) await client.query("select set_config('frontdesk.source', $1, true)", [checkout.details.traffic_source]);
    // The once-only gate: concurrent return-page and callback calls race here.
    const claimed = (await client.query(
      `update chapa_checkouts set status = 'paid', paid_at = now() where tx_ref = $1 and status = 'pending' returning tx_ref`, [txRef],
    )).rows.length > 0;
    if (!claimed) return null;
    return fulfil(client, checkout, paid.amount);
  });
  await after?.();
  return result('paid');
}

type Client = Parameters<Parameters<typeof transaction>[0]>[0];

/** Writes the paid record; returns the notification to send after commit. */
async function fulfil(client: Client, checkout: Checkout, amount: number): Promise<() => Promise<unknown>> {
  const d = checkout.details;
  const businessId = checkout.business_id;
  const payment = (kind: string, email: string, description: string) => client.query(
    `insert into payments (business_id, kind, amount, currency, payment_ref, payer_email, description) values ($1, $2, $3, $4, $5, $6, $7)`,
    [businessId, kind, amount, checkout.currency, checkout.tx_ref, email, description],
  );

  switch (checkout.kind) {
    case 'deposit': {
      const { id } = (await client.query<{ id: string }>(
        `insert into item_bookings (item_id, business_id, client_name, client_email, client_phone, deposit_amount, payment_ref, status, notes)
         values ($1, $2, $3, $4, $5, $6, $7, 'confirmed', $8) returning id`,
        [d.item_id, businessId, d.name, d.email, d.phone, amount, checkout.tx_ref, d.notes ?? ''],
      )).rows[0];
      await payment('deposit', d.email, `Deposit for ${d.item_title}`);
      return () => depositPaid(id);
    }
    case 'purchase': {
      const { id } = (await client.query<{ id: string }>(
        `insert into item_orders (item_id, business_id, buyer_name, buyer_email, buyer_phone, purchase_price, payment_ref,
           payment_status, status, ship_address, ship_city, ship_state, ship_zip, ship_country, notes)
         values ($1, $2, $3, $4, $5, $6, $7, 'paid', 'confirmed', $8, $9, $10, $11, $12, $13) returning id`,
        [d.item_id, businessId, d.name, d.email, d.phone, amount, checkout.tx_ref,
          d.ship_address ?? '', d.ship_city ?? '', d.ship_state ?? '', d.ship_zip ?? '', d.ship_country ?? '', d.notes ?? ''],
      )).rows[0];
      await payment('order', d.email, `Order: ${d.item_title}`);
      await client.query(
        `insert into order_events (order_id, type, title, description) values ($1, 'confirmed', 'Order Placed', 'Payment received — the seller is preparing your order.')`,
        [id],
      );
      return () => orderPlaced(id);
    }
    case 'appointment': {
      const updated = (await client.query(
        `update appointments set payment_status = 'paid', payment_method = 'online', amount_paid = $1
         where id = $2 and payment_status <> 'paid' returning id`,
        [amount, d.appointment_id],
      )).rows.length > 0;
      if (!updated) return async () => undefined;
      await payment('appointment', d.email, `Appointment: ${d.service}`);
      return () => appointmentPaidOnline(d.appointment_id, amount);
    }
    case 'plan': {
      const plan = d.plan as 'pro' | 'business';
      await activatePlan(client, businessId, plan, { amount, currency: checkout.currency, ref: checkout.tx_ref, note: `${PLANS[plan].name} plan — 30 days` });
      return async () => undefined;
    }
    case 'website':
      await activateWebsite(client, businessId, { amount, currency: checkout.currency, ref: checkout.tx_ref, note: 'Website Builder — monthly subscription' });
      return async () => undefined;
  }
}

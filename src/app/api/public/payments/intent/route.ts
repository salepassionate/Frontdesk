import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { publicItem } from '@/lib/public-catalog';
import { tenantStripe, toMinorUnits } from '@/lib/stripe';

/**
 * Starts an item payment on the business's Stripe (APP_SPEC A5, Flows 5 and 7):
 *   kind "deposit"  — "Book & Pay Deposit · $X" (items with a deposit amount)
 *   kind "purchase" — "Buy Now" for products with a fixed price (our design)
 * Customer and shipping details travel in the PaymentIntent metadata; the
 * booking/order is written by /api/public/payments/confirm after payment.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const item = await publicItem(String(body.itemId ?? ''));
    if (!item || item.status !== 'active') throw new HttpError(404, 'This item is no longer available.');
    const kind = body.kind === 'purchase' ? 'purchase' : 'deposit';
    const name = String(body.name ?? '').trim().slice(0, 120);
    const email = String(body.email ?? '').trim().slice(0, 254);
    const phone = String(body.phone ?? '').trim().slice(0, 40);
    if (name.length < 2) throw new HttpError(400, 'Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');

    let amount: number;
    const metadata: Record<string, string> = {
      item_id: item.id, business_id: item.business_id, kind, name, email, phone,
      notes: String(body.notes ?? '').trim().slice(0, 450),
    };
    if (kind === 'deposit') {
      if (!item.deposit_amount) throw new HttpError(400, 'This item does not take deposits.');
      amount = item.deposit_amount;
    } else {
      if (item.item_type !== 'product' || item.price_type !== 'fixed' || item.price <= 0) throw new HttpError(400, 'This item cannot be bought online.');
      amount = item.price;
      const ship = body.shipping ?? {};
      for (const field of ['address', 'city', 'state', 'zip', 'country'] as const) {
        metadata[`ship_${field}`] = String(ship[field] ?? '').trim().slice(0, 200);
      }
      if (!metadata.ship_address || !metadata.ship_city) throw new HttpError(400, 'Enter the shipping address.');
    }

    const tenant = await tenantStripe(item.business_id);
    if (!tenant) throw new HttpError(400, 'Online payments are not set up for this business yet.');
    const intent = await tenant.stripe.paymentIntents.create({
      amount: toMinorUnits(amount, item.currency),
      currency: item.currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      receipt_email: email,
      description: `${kind === 'deposit' ? 'Deposit' : 'Purchase'}: ${item.title}`.slice(0, 200),
      metadata,
    });
    return ok({ clientSecret: intent.client_secret, publishableKey: tenant.publishableKey, amount, currency: item.currency });
  } catch (error) {
    // Stripe rejects bad keys/amounts with a readable message.
    if (error && typeof error === 'object' && 'type' in error && String(error.type).startsWith('Stripe')) {
      return fail(new HttpError(400, `Payment could not start: ${(error as unknown as Error).message}`));
    }
    return fail(error);
  }
}

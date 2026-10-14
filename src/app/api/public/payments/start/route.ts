import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { startCheckout } from '@/lib/payments';
import { publicItem } from '@/lib/public-catalog';
import { cleanSource } from '@/lib/traffic';

/**
 * Starts an item payment on the business's Chapa account (APP_SPEC A5, Flows 5 and 7):
 *   kind "deposit"  — "Book & Pay Deposit · X" (items with a deposit amount)
 *   kind "purchase" — "Buy Now" for products with a fixed price (our design)
 * Returns Chapa's checkout URL; the booking/order is written once Chapa
 * confirms the payment (lib/payments.ts).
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
    const details: Record<string, string> = {
      item_id: item.id, item_title: item.title, name, email, phone,
      notes: String(body.notes ?? '').trim().slice(0, 450),
      traffic_source: cleanSource(body.trafficSource),
    };
    if (kind === 'deposit') {
      if (!item.deposit_amount) throw new HttpError(400, 'This item does not take deposits.');
      amount = item.deposit_amount;
    } else {
      if (item.item_type !== 'product' || item.price_type !== 'fixed' || item.price <= 0) throw new HttpError(400, 'This item cannot be bought online.');
      amount = item.price;
      const ship = body.shipping ?? {};
      for (const field of ['address', 'city', 'state', 'zip', 'country'] as const) {
        details[`ship_${field}`] = String(ship[field] ?? '').trim().slice(0, 200);
      }
      if (!details.ship_address || !details.ship_city) throw new HttpError(400, 'Enter the shipping address.');
    }

    const checkoutUrl = await startCheckout({
      businessId: item.business_id, payee: 'business', kind, amount, currency: item.currency, details,
      returnPath: kind === 'deposit' ? '/portal/bookings' : '/portal/purchases',
      customer: { name, email, phone },
      title: kind === 'deposit' ? 'Deposit' : 'Purchase', description: item.title,
    });
    return ok({ checkoutUrl });
  } catch (error) { return fail(error); }
}

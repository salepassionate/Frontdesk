import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { fromMinorUnits, platformStripe } from '@/lib/stripe';
import { activateWebsite } from '@/lib/website-billing';

// After the $29 payment: verify it with Stripe, then activate and publish once.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const intentId = String((await readJson(request)).paymentIntentId ?? '');
    if (!/^pi_[A-Za-z0-9]+$/.test(intentId)) throw new HttpError(400, 'Invalid payment.');
    const platform = platformStripe();
    if (!platform) throw new HttpError(400, 'Platform payments are not configured.');
    const intent = await platform.stripe.paymentIntents.retrieve(intentId);
    if (intent.metadata.kind !== 'website' || intent.metadata.business_id !== business.id) throw new HttpError(400, 'This payment is for something else.');
    if (intent.status !== 'succeeded') throw new HttpError(402, `Payment not completed (${intent.status.replaceAll('_', ' ')}).`);
    const [already] = await query('select 1 from payments where stripe_payment_intent_id = $1', [intent.id]);
    if (!already) {
      await transaction(client => activateWebsite(client, business.id, {
        amount: fromMinorUnits(intent.amount_received, intent.currency), intentId: intent.id, note: 'Website Builder — monthly subscription',
      }));
    }
    return ok({ published: true });
  } catch (error) { return fail(error); }
}

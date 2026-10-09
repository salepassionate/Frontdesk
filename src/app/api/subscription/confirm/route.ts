import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { activatePlan } from '@/lib/plans';
import { fromMinorUnits, platformStripe } from '@/lib/stripe';
import { PLANS } from '@/constants';

// After the plan payment: verify with Stripe, then activate once.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const intentId = String((await readJson(request)).paymentIntentId ?? '');
    if (!/^pi_[A-Za-z0-9]+$/.test(intentId)) throw new HttpError(400, 'Invalid payment.');
    const platform = platformStripe();
    if (!platform) throw new HttpError(400, 'Platform payments are not configured.');
    const intent = await platform.stripe.paymentIntents.retrieve(intentId);
    const plan = intent.metadata.plan;
    if (intent.metadata.kind !== 'plan' || intent.metadata.business_id !== business.id || (plan !== 'pro' && plan !== 'business')) {
      throw new HttpError(400, 'This payment is for something else.');
    }
    if (intent.status !== 'succeeded') throw new HttpError(402, `Payment not completed (${intent.status.replaceAll('_', ' ')}).`);
    const [already] = await query('select 1 from payments where stripe_payment_intent_id = $1', [intent.id]);
    if (!already) {
      await transaction(client => activatePlan(client, business.id, plan, {
        amount: fromMinorUnits(intent.amount_received, intent.currency), intentId: intent.id, note: `${PLANS[plan].name} plan — 30 days`,
      }));
    }
    return ok({ activated: true, plan });
  } catch (error) { return fail(error); }
}

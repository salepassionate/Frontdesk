import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { activatePlan } from '@/lib/plans';
import { devFreeCheckout, platformStripe, toMinorUnits } from '@/lib/stripe';
import { PLANS } from '@/constants';

/**
 * "Upgrade to {Plan}" (APP_SPEC C19, Flow 16): a PaymentIntent on the platform
 * Stripe account for one 30-day period, confirmed by /api/subscription/confirm;
 * or, locally with DEV_FREE_CHECKOUT=1, activated at once without payment.
 */
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const requested = (await readJson(request)).plan;
    if (requested !== 'pro' && requested !== 'business') throw new HttpError(400, 'Choose Pro or Business.');
    const plan: 'pro' | 'business' = requested;
    if (plan === business.plan) throw new HttpError(400, `You are already on the ${PLANS[plan].name} plan.`);
    const platform = platformStripe();
    if (platform) {
      const intent = await platform.stripe.paymentIntents.create({
        amount: toMinorUnits(PLANS[plan].price, 'USD'), currency: 'usd', automatic_payment_methods: { enabled: true },
        description: `${PLANS[plan].name} plan — ${business.name} (30 days)`,
        metadata: { kind: 'plan', plan, business_id: business.id },
      });
      return ok({ activated: false, clientSecret: intent.client_secret, publishableKey: platform.publishableKey });
    }
    if (devFreeCheckout()) {
      await transaction(client => activatePlan(client, business.id, plan, { amount: 0, intentId: '', note: `${PLANS[plan].name} plan — local test checkout (no charge)` }));
      return ok({ activated: true, testCheckout: true });
    }
    throw new HttpError(400, 'Payments are not set up: add the platform Stripe keys, or DEV_FREE_CHECKOUT=1 for local testing (see docs/SETUP.md).');
  } catch (error) { return fail(error); }
}

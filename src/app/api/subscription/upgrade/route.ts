import { HttpError, fail, ok, readJson, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { devFreeCheckout, platformChapaKey } from '@/lib/chapa';
import { transaction } from '@/lib/db';
import { startCheckout } from '@/lib/payments';
import { activatePlan } from '@/lib/plans';
import { PLANS, PLATFORM_CURRENCY } from '@/constants';

/**
 * "Upgrade to {Plan}" (APP_SPEC C19, Flow 16): a Chapa checkout on the platform
 * account for one 30-day period, activated once Chapa confirms it; or, locally
 * with DEV_FREE_CHECKOUT=1, activated at once without payment.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user, { roles: OWNER_ONLY });
    const requested = (await readJson(request)).plan;
    if (requested !== 'pro' && requested !== 'business') throw new HttpError(400, 'Choose Pro or Business.');
    const plan: 'pro' | 'business' = requested;
    if (plan === business.plan) throw new HttpError(400, `You are already on the ${PLANS[plan].name} plan.`);
    if (platformChapaKey()) {
      const checkoutUrl = await startCheckout({
        businessId: business.id, payee: 'platform', kind: 'plan', amount: PLANS[plan].price, currency: PLATFORM_CURRENCY,
        details: { plan }, returnPath: '/dashboard/subscription',
        customer: { email: user.email, name: user.full_name }, title: `${PLANS[plan].name} plan`, description: `${business.name} 30 days`,
      });
      return ok({ activated: false, checkoutUrl });
    }
    if (devFreeCheckout()) {
      await transaction(client => activatePlan(client, business.id, plan, { amount: 0, currency: PLATFORM_CURRENCY, ref: '', note: `${PLANS[plan].name} plan — local test checkout (no charge)` }));
      return ok({ activated: true, testCheckout: true });
    }
    throw new HttpError(400, 'Payments are not set up: add CHAPA_SECRET_KEY, or DEV_FREE_CHECKOUT=1 for local testing (see docs/SETUP.md).');
  } catch (error) { return fail(error); }
}

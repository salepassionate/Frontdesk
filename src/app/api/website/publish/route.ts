import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { devFreeCheckout, platformStripe, toMinorUnits } from '@/lib/stripe';
import { activateWebsite } from '@/lib/website-billing';
import { WEBSITE_BUILDER_PRICE } from '@/constants';

/**
 * "Publish" (APP_SPEC C18, Flow 18). With an active subscription the site
 * goes live at once; otherwise the $29 monthly payment comes first:
 *   - platform Stripe configured → returns a PaymentIntent for the checkout modal
 *   - DEV_FREE_CHECKOUT=1 (local only) → activates without payment
 */
export async function POST() {
  try {
    const business = await requireBusiness(await requireUser());
    const [site] = await query<{ subscription_status: string; active: boolean }>(
      `select subscription_status, (subscription_status = 'active' and subscription_period_end > now()) as active
       from agency_websites where business_id = $1`,
      [business.id],
    );
    if (!site) throw new HttpError(400, 'Save your website first.');
    if (site.active) {
      await query('update agency_websites set is_published = true, updated_at = now() where business_id = $1', [business.id]);
      return ok({ published: true });
    }
    const platform = platformStripe();
    if (platform) {
      const intent = await platform.stripe.paymentIntents.create({
        amount: toMinorUnits(WEBSITE_BUILDER_PRICE, 'USD'), currency: 'usd',
        automatic_payment_methods: { enabled: true },
        description: `Website Builder — ${business.name} (monthly)`,
        metadata: { kind: 'website', business_id: business.id },
      });
      return ok({ published: false, clientSecret: intent.client_secret, publishableKey: platform.publishableKey, amount: WEBSITE_BUILDER_PRICE });
    }
    if (devFreeCheckout()) {
      await transaction(client => activateWebsite(client, business.id, { amount: 0, intentId: '', note: 'Website Builder — local test checkout (no charge)' }));
      return ok({ published: true, testCheckout: true });
    }
    throw new HttpError(400, 'Payments are not set up: add the platform Stripe keys, or DEV_FREE_CHECKOUT=1 for local testing (see docs/SETUP.md).');
  } catch (error) { return fail(error); }
}

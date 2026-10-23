import { HttpError, fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { devFreeCheckout, platformChapaKey } from '@/lib/chapa';
import { query, transaction } from '@/lib/db';
import { startCheckout } from '@/lib/payments';
import { activateWebsite } from '@/lib/website-billing';
import { PLATFORM_CURRENCY, WEBSITE_BUILDER_PRICE } from '@/constants';

/**
 * "Publish" (APP_SPEC C18, Flow 18). With an active subscription the site
 * goes live at once; otherwise the monthly payment comes first:
 *   - platform Chapa key configured → returns Chapa's checkout URL
 *   - DEV_FREE_CHECKOUT=1 (local only) → activates without payment
 */
export async function POST() {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user, { roles: OWNER_ONLY });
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
    if (platformChapaKey()) {
      const checkoutUrl = await startCheckout({
        businessId: business.id, payee: 'platform', kind: 'website', amount: WEBSITE_BUILDER_PRICE, currency: PLATFORM_CURRENCY,
        details: {}, returnPath: '/dashboard/website',
        customer: { email: user.email, name: user.full_name }, title: 'Website Builder', description: `${business.name} monthly`,
      });
      return ok({ published: false, checkoutUrl });
    }
    if (devFreeCheckout()) {
      await transaction(client => activateWebsite(client, business.id, { amount: 0, currency: PLATFORM_CURRENCY, ref: '', note: 'Website Builder — local test checkout (no charge)' }));
      return ok({ published: true, testCheckout: true });
    }
    throw new HttpError(400, 'Payments are not set up: add CHAPA_SECRET_KEY, or DEV_FREE_CHECKOUT=1 for local testing (see docs/SETUP.md).');
  } catch (error) { return fail(error); }
}

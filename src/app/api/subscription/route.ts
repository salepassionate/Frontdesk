import { fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { query } from '@/lib/db';
import { planState } from '@/lib/plans';
import { devFreeCheckout, platformChapaKey } from '@/lib/chapa';

// Plan & Billing (APP_SPEC C19): current plan, usage, website add-on, checkout mode.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const [website] = await query<{ subscription_status: string; subscription_period_end: string | null; is_published: boolean; slug: string }>(
      'select subscription_status, subscription_period_end, is_published, slug from agency_websites where business_id = $1', [business.id],
    );
    return ok({
      state: await planState(business.id, business.plan),
      website: website ?? null,
      checkout: platformChapaKey() ? 'chapa' : devFreeCheckout() ? 'dev' : 'none',
    });
  } catch (error) { return fail(error); }
}

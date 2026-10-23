import { HttpError, fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { query } from '@/lib/db';

// "Cancel plan" (a design gap in the video): no renewal; the paid plan stays
// until the period ends, then the business is back on Free.
export async function POST() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    if (business.plan === 'free') throw new HttpError(400, 'You are on the Free plan.');
    const rows = await query(
      `update subscriptions set status = 'canceled' where business_id = $1 and kind = 'plan' and status = 'active' and period_end > now() returning period_end`,
      [business.id],
    );
    if (!rows.length) throw new HttpError(400, 'No active subscription to cancel.');
    return ok({ canceled: true });
  } catch (error) { return fail(error); }
}

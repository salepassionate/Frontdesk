import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// "Unpublish": takes the site offline; the paid period is kept, so publishing
// again before it ends needs no new payment.
export async function POST() {
  try {
    const business = await requireBusiness(await requireUser());
    await query('update agency_websites set is_published = false, updated_at = now() where business_id = $1', [business.id]);
    return ok({ published: false });
  } catch (error) { return fail(error); }
}

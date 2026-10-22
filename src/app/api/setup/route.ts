import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { setupState } from '@/lib/shop-setup';

// Shop setup wizard (/dashboard/setup): the template the owner picked, whether
// setup was finished or skipped, and what is still missing.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const state = await transaction(client => setupState(client, business.id));
    return ok({ ...state, industry_id: business.industry_id });
  } catch (error) { return fail(error); }
}

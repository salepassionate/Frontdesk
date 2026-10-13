import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { businessSkills } from '@/lib/skills';

// AI Skills page: the industry's skill menu with this business's choices.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok(await businessSkills(business.id, business.industry_id));
  } catch (error) { return fail(error); }
}

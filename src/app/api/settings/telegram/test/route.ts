import { fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { testBot } from '@/lib/telegram';

export async function POST() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const result = await testBot(business.id);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}

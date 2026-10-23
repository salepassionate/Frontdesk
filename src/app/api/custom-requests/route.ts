import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { listCustomRequests } from '@/lib/custom-requests';
import { businessModules } from '@/lib/modules';

// Orders › Custom blends (db/modules.sql): requests the AI collected on Telegram.
// Salespeople may read them; quoting is for the owner and managers.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const [requests, modules] = await Promise.all([listCustomRequests(business.id), businessModules(business.id)]);
    return ok({ requests, enabled: modules.includes('custom_blends'), currency: business.currency });
  } catch (error) { return fail(error); }
}

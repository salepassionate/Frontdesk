import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { addCustomer, listCustomers } from '@/lib/pipeline';

// Pipeline page: every buyer with stage, source and follow-up flag.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    return ok({ customers: await listCustomers(business.id) });
  } catch (error) { return fail(error); }
}

// "Add customer": walk-ins, phone calls, referrals.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    return ok({ id: await addCustomer(business.id, await readJson(request)) }, 201);
  } catch (error) { return fail(error); }
}

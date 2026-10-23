import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { customerWithEvents, updateCustomer } from '@/lib/pipeline';

type Params = { params: Promise<{ id: string }> };

// One buyer's card: details + timeline.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    return ok({ ...(await customerWithEvents(business.id, id)), timezone: business.timezone });
  } catch (error) { return fail(error); }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await updateCustomer(business.id, id, await readJson(request));
    return ok({ ...(await customerWithEvents(business.id, id)), timezone: business.timezone });
  } catch (error) { return fail(error); }
}

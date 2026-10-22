import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { moveSalesOrder } from '@/lib/sales-orders';

type Params = { params: Promise<{ id: string }> };

/** "Mark fulfilled" / "Cancel": { status: 'fulfilled' | 'cancelled' }. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const { status } = await readJson(request);
    await moveSalesOrder(business.id, id, String(status ?? ''));
    return ok({ status });
  } catch (error) { return fail(error); }
}

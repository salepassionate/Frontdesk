import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { advanceSalesOrder, cancelSalesOrder } from '@/lib/sales-orders';

type Params = { params: Promise<{ id: string }> };

/**
 * Delivery progress or "Cancel": { status: 'out_for_delivery' | 'ready_for_pickup' | 'fulfilled' | 'cancelled' }.
 * Progress steps tell the buyer on Telegram; `warning` says when that failed.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const status = String((await readJson(request)).status ?? '');
    if (status === 'cancelled') {
      await cancelSalesOrder(business.id, id);
      return ok({ status, notified: false, warning: '' });
    }
    return ok(await advanceSalesOrder(business.id, id, status));
  } catch (error) { return fail(error); }
}

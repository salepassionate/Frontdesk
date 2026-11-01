import { HttpError, fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { advanceSalesOrder, cancelSalesOrder } from '@/lib/sales-orders';
import { query } from '@/lib/db';

// Called by Owner Jarvis when the owner approves a "move this order along" action card: delivery
// progress (out_for_delivery, ready_for_pickup, fulfilled) or cancelling it. Mirrors
// PATCH /api/sales-orders/[id] but resolves the order by its order_number, same as
// /api/internal/agent/orders/review. Authenticated with the shared INTERNAL_API_SECRET.

const STATUSES = ['out_for_delivery', 'ready_for_pickup', 'fulfilled', 'cancelled'];

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const orderNumber = String(body.order_number ?? '').trim();
    if (!orderNumber) throw new HttpError(400, 'order_number is required.');
    const status = String(body.status ?? '');
    if (!STATUSES.includes(status)) throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}.`);

    const [order] = await query<{ id: string }>(
      'select id from sales_orders where business_id = $1 and order_number = $2',
      [businessId, orderNumber],
    );
    if (!order) throw new HttpError(404, `No order ${orderNumber} found.`);

    if (status === 'cancelled') {
      await cancelSalesOrder(businessId, order.id);
      return ok({ status, notified: false, warning: '' });
    }
    return ok(await advanceSalesOrder(businessId, order.id, status));
  } catch (error) { return fail(error); }
}

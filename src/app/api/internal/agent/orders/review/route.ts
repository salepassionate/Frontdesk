import { HttpError, fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';
import { reviewSalesOrder } from '@/lib/sales-orders';

// Called by Owner Jarvis when the owner approves a "review this order" action card. Takes the
// human-friendly order_number (what the owner actually says/sees) rather than the order's id, and
// resolves it server-side - mirrors the dashboard's own POST /api/sales-orders/[id]/review.
// Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const orderNumber = String(body.order_number ?? '').trim();
    if (!orderNumber) throw new HttpError(400, 'order_number is required.');
    if (typeof body.approve !== 'boolean') throw new HttpError(400, 'Choose approve or reject.');
    const note = String(body.note ?? '').trim();

    const [order] = await query<{ id: string }>(
      'select id from sales_orders where business_id = $1 and order_number = $2',
      [businessId, orderNumber],
    );
    if (!order) throw new HttpError(404, `No order ${orderNumber} found.`);

    return ok(await reviewSalesOrder(businessId, order.id, body.approve, note));
  } catch (error) { return fail(error); }
}

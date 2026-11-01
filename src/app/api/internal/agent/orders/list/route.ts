import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { listSalesOrders } from '@/lib/sales-orders';

// Called by Owner Jarvis's get_orders tool. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    return ok({ orders: await listSalesOrders(businessId) });
  } catch (error) { return fail(error); }
}

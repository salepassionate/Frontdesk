import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { listSalesOrders } from '@/lib/sales-orders';

// Orders page › Chat orders: orders the AI prepared on Telegram (db/sales.sql).
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok({ currency: business.currency, orders: await listSalesOrders(business.id) });
  } catch (error) { return fail(error); }
}

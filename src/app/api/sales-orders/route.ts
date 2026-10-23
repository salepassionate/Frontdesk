import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { listSalesOrders, salesRating } from '@/lib/sales-orders';

// Orders page › Chat orders: orders the AI prepared on Telegram (db/sales.sql).
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const [orders, rating] = await Promise.all([listSalesOrders(business.id), salesRating(business.id)]);
    // Payment screenshots are for whoever approves orders, not for salespeople.
    return ok({
      currency: business.currency,
      rating,
      orders: business.role === 'sales' ? orders.map(order => ({ ...order, proofs: [] })) : orders,
    });
  } catch (error) { return fail(error); }
}

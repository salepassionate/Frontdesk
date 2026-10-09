import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { orderStatusChanged } from '@/lib/events';

type Params = { params: Promise<{ id: string }> };

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

/**
 * "Update status:" (APP_SPEC C7, Flow 7). Completing an order adds the
 * "Order Delivered" tracking event; every change emails the buyer.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const { status } = await readJson(request);
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
    const changed = await transaction(async client => {
      const current = (await client.query<{ status: string }>(
        'select status from item_orders where id = $1 and business_id = $2 for update', [id, business.id],
      )).rows[0];
      if (!current) throw new HttpError(404, 'Order not found.');
      if (current.status === status) return false;
      await client.query('update item_orders set status = $1 where id = $2', [status, id]);
      const label = status.charAt(0).toUpperCase() + status.slice(1);
      await client.query(
        'insert into order_events (order_id, type, title, description) values ($1, $2, $3, $4)',
        status === 'completed'
          ? [id, 'delivered', 'Order Delivered', 'Order status changed to Completed']
          : [id, status, `Order ${label}`, `Order status changed to ${label}`],
      );
      return true;
    });
    return ok({ emailed: changed ? await orderStatusChanged(id) : [] });
  } catch (error) { return fail(error); }
}


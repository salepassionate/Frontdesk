import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string; eventId: string }> };

// Trash icon on a timeline entry.
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id, eventId } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query(
      `delete from order_events e using item_orders o
       where e.id = $1 and e.order_id = $2 and o.id = e.order_id and o.business_id = $3 returning e.id`,
      [eventId, id, business.id],
    );
    if (!rows.length) throw new HttpError(404, 'Event not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

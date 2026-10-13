import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

const STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

// Deposit booking status (Storefront › Bookings tab). Refunds happen in the Chapa dashboard.
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const { status } = await readJson(request);
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
    const rows = await query('update item_bookings set status = $1 where id = $2 and business_id = $3 returning id', [status, id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Booking not found.');
    return ok({ id });
  } catch (error) { return fail(error); }
}

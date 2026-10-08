import { HttpError, fail, ok, readJson, requireBusinessId, requireUser, toAppointment } from '@/lib/api-server';
import { query } from '@/lib/db';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const businessId = await requireBusinessId(await requireUser());
    const { status } = await readJson(request);
    if (status !== 'completed' && status !== 'cancelled') throw new HttpError(400, 'Status must be completed or cancelled.');
    const [row] = await query(
      `update appointments set status = $3
       where id = $1 and business_id = $2 and status = 'scheduled' returning *`,
      [id, businessId, status],
    );
    if (!row) throw new HttpError(404, 'Only scheduled appointments can be changed.');
    return ok({ appointment: toAppointment(row) });
  } catch (error) { return fail(error); }
}

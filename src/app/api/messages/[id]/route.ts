import { HttpError, fail, ok, readJson, requireBusinessId, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const businessId = await requireBusinessId(await requireUser());
    const { status } = await readJson(request);
    if (status !== 'new' && status !== 'done') throw new HttpError(400, 'Status must be new or done.');
    const rows = await query('update messages set status = $3 where id = $1 and business_id = $2 returning id', [id, businessId, status]);
    if (!rows.length) throw new HttpError(404, 'Message not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

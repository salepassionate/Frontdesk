import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { updateService } from '@/lib/services';

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    await updateService(business.id, id, await readJson(request));
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from services where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Service not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

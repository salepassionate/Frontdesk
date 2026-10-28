import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseService } from '@/lib/validators';

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const service = parseService(await readJson(request));
    const rows = await query(
      `update services set name = $3, description = $4, category = $5, duration_minutes = $6, price_type = $7,
         price = $8, price_max = $9, is_active = $10, images = $11
       where id = $1 and business_id = $2 returning id`,
      [id, business.id, service.name, service.description, service.category, service.duration_minutes,
        service.price_type, service.price, service.price_max, service.is_active, service.images],
    );
    if (!rows.length) throw new HttpError(404, 'Service not found.');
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

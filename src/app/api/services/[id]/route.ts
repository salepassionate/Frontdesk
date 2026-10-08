import { HttpError, fail, ok, readJson, requireBusinessId, requireUser, toService } from '@/lib/api-server';
import { validateService } from '@/lib/booking';
import { query } from '@/lib/db';
import { serviceSchema } from '@/validations';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const businessId = await requireBusinessId(await requireUser());
    const result = serviceSchema.safeParse(await readJson(request));
    if (!result.success) throw new HttpError(400, 'Invalid service.');
    const service = { ...result.data, id, business_id: businessId };
    const issue = validateService(service);
    if (issue) throw new HttpError(400, issue);
    const [row] = await query(
      `update services set name = $3, duration_minutes = $4, price = $5, active = $6
       where id = $1 and business_id = $2 returning *`,
      [id, businessId, service.name, service.duration_minutes, service.price, service.active],
    );
    if (!row) throw new HttpError(404, 'Service not found.');
    return ok({ service: toService(row) });
  } catch (error) { return fail(error); }
}

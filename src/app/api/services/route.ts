import { HttpError, fail, ok, readJson, requireBusinessId, requireUser, toService } from '@/lib/api-server';
import { validateService } from '@/lib/booking';
import { query } from '@/lib/db';
import { serviceSchema } from '@/validations';

export async function POST(request: Request) {
  try {
    const businessId = await requireBusinessId(await requireUser());
    const result = serviceSchema.safeParse(await readJson(request));
    if (!result.success) throw new HttpError(400, 'Invalid service.');
    const service = { ...result.data, business_id: businessId };
    const issue = validateService(service);
    if (issue) throw new HttpError(400, issue);
    const [row] = await query(
      `insert into services (id, business_id, name, duration_minutes, price, active)
       values ($1, $2, $3, $4, $5, $6) returning *`,
      [service.id, businessId, service.name, service.duration_minutes, service.price, service.active],
    );
    return ok({ service: toService(row) }, 201);
  } catch (error) { return fail(error); }
}

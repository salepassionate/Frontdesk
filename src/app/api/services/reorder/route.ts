import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Saves the drag-and-drop order of the service list.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { ids } = await readJson(request);
    if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) throw new HttpError(400, 'Invalid order.');
    await query(
      `update services s set sort_order = o.position
       from unnest($2::uuid[]) with ordinality as o(id, position)
       where s.id = o.id and s.business_id = $1`,
      [business.id, ids],
    );
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

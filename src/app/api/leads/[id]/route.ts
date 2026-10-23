import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

const STATUSES = ['new', 'contacted', 'qualified', 'converted', 'lost'];

// Lead status / notes (the detail UI is a design gap in the video, APP_SPEC C9).
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const body = await readJson(request);
    if (body.status !== undefined && !STATUSES.includes(body.status)) throw new HttpError(400, 'Unknown lead status.');
    const notes = body.notes === undefined ? null : String(body.notes).slice(0, 2000);
    const [lead] = await query(
      `update leads set status = coalesce($1, status), notes = coalesce($2, notes)
       where id = $3 and business_id = $4 returning id, status, notes`,
      [body.status ?? null, notes, id, business.id],
    );
    if (!lead) throw new HttpError(404, 'Lead not found.');
    return ok({ lead });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from leads where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Lead not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

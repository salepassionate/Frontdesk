import { HttpError, fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

// "Revoke": the invitation link stops working.
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const rows = await query('delete from staff_invites where id = $1 and business_id = $2 and accepted_at is null returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Invitation not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

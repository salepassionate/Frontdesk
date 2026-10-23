import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// Notifications page (APP_SPEC C20): list, "Mark all read", "Clear read".
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const notifications = await query(
      `select id, type, title, description, link, is_read, created_at
       from notifications where business_id = $1 order by created_at desc limit 300`,
      [business.id],
    );
    return ok({ notifications, timezone: business.timezone });
  } catch (error) { return fail(error); }
}

export async function PATCH(request: Request) {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const body = await readJson(request);
    if (body.action !== 'read_all') throw new HttpError(400, 'Unknown action.');
    await query('update notifications set is_read = true where business_id = $1 and not is_read', [business.id]);
    return ok({ updated: true });
  } catch (error) { return fail(error); }
}

export async function DELETE() {
  try {
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from notifications where business_id = $1 and is_read returning id', [business.id]);
    return ok({ deleted: rows.length });
  } catch (error) { return fail(error); }
}

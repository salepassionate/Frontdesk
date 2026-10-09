import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { TICKET_SELECT } from '@/lib/support';

// Dashboard Support (APP_SPEC C21): the business's client tickets.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const tickets = await query(`${TICKET_SELECT} where t.business_id = $1 order by t.updated_at desc`, [business.id]);
    return ok({ tickets });
  } catch (error) { return fail(error); }
}

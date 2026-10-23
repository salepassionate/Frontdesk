import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// Call Log rows (APP_SPEC C8): voice calls plus form/portal bookings.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const conversations = await query(
      `select c.id, c.caller_name, c.caller_phone, c.caller_email::text as caller_email, c.source, c.status, c.sentiment,
              c.booked, c.duration_seconds, c.started_at, a.name as agent_name
       from conversations c left join agents a on a.id = c.agent_id
       where c.business_id = $1 order by c.started_at desc limit 500`,
      [business.id],
    );
    return ok({ conversations, timezone: business.timezone });
  } catch (error) { return fail(error); }
}

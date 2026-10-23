import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// All of the business's appointments for the {Appointments} table and the
// Schedule calendar (APP_SPEC C10–C11). Filtering happens in the browser.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const appointments = await query(
      `select a.id, a.customer_name, a.customer_email::text as customer_email, a.customer_phone, a.service_name,
              a.interest, a.budget, a.notes, a.scheduled_at, a.duration_minutes, a.status, a.payment_status,
              a.payment_method, a.amount_paid::float as amount_paid, a.source, a.created_at,
              s.price::float as service_price, s.price_type as service_price_type
       from appointments a left join services s on s.id = a.service_id
       where a.business_id = $1 order by a.scheduled_at desc`,
      [business.id],
    );
    return ok({ appointments, timezone: business.timezone, currency: business.currency });
  } catch (error) { return fail(error); }
}

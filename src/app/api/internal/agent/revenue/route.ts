import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's get_revenue_and_appointments tool. Authenticated with the shared
// INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');

    const [todayRev] = await query<{ revenue: number; count: number }>(
      `select coalesce(sum(amount_paid), 0)::float as revenue, count(*)::int as count
       from appointments where business_id = $1 and scheduled_at::date = current_date and payment_status = 'paid'`,
      [businessId],
    );
    const upcoming = await query<{
      service_name: string; customer_name: string; customer_phone: string; scheduled_at: string; status: string;
    }>(
      `select service_name, customer_name, customer_phone, scheduled_at, status
       from appointments where business_id = $1 and scheduled_at >= current_date
       order by scheduled_at asc limit 6`,
      [businessId],
    );
    return ok({
      todayPaidRevenue: todayRev?.revenue ?? 0,
      todayPaidCount: todayRev?.count ?? 0,
      upcomingAppointments: upcoming,
    });
  } catch (error) { return fail(error); }
}

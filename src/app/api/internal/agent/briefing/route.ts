import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's get_executive_morning_briefing tool. Authenticated with the shared
// INTERNAL_API_SECRET. Returns raw stats only - the industry-specific wording and spoken summary
// are assembled on the Jarvis side, not here.

type ConvStats = { total_calls: number; avg_duration: number; booked_calls: number; positive_sentiment: number };

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');

    const [biz] = await query<{ name: string; currency: string; industry_id: string }>(
      'select name, currency, industry_id from businesses where id = $1', [businessId],
    );

    const CONV_STATS_SELECT = `
      select count(*)::int as total_calls,
             coalesce(round(avg(duration_seconds)), 0)::int as avg_duration,
             count(*) filter (where booked = true)::int as booked_calls,
             count(*) filter (where sentiment ilike '%positive%')::int as positive_sentiment
      from conversations where business_id = $1`;

    let [convStats] = await query<ConvStats>(`${CONV_STATS_SELECT} and started_at >= current_date`, [businessId]);
    const isToday = (convStats?.total_calls ?? 0) > 0;
    if (!isToday) {
      [convStats] = await query<ConvStats>(CONV_STATS_SELECT, [businessId]);
    }

    const [revRow] = await query<{ revenue: number }>(
      `select coalesce(sum(amount_paid), 0)::float as revenue from appointments
       where business_id = $1 and scheduled_at::date = current_date and payment_status = 'paid'`,
      [businessId],
    );
    const [upcomingRow] = await query<{ count: number }>(
      `select count(*)::int as count from appointments where business_id = $1 and scheduled_at >= current_date`,
      [businessId],
    );
    const [catalogRow] = await query<{ count: number }>(
      `select count(*)::int as count from catalog_items where business_id = $1 and status = 'active'`,
      [businessId],
    );

    return ok({
      businessName: biz?.name ?? 'Your Business',
      currency: biz?.currency ?? 'ETB',
      industryId: biz?.industry_id ?? 'other',
      isToday,
      totalCalls: convStats?.total_calls ?? 0,
      avgDuration: convStats?.avg_duration ?? 0,
      bookedCalls: convStats?.booked_calls ?? 0,
      positiveSentiment: convStats?.positive_sentiment ?? 0,
      revenue: revRow?.revenue ?? 0,
      upcomingCount: upcomingRow?.count ?? 0,
      catalogCount: catalogRow?.count ?? 0,
    });
  } catch (error) { return fail(error); }
}

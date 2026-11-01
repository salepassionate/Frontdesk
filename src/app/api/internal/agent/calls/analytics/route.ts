import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's get_call_analytics tool. Authenticated with the shared
// INTERNAL_API_SECRET. period is one of two fixed strings, never interpolated from the request
// body itself, so splicing the resolved clause into the query text is safe.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const period = String(body.period ?? 'today') === 'today' ? 'today' : 'week';
    const intervalClause = period === 'today' ? 'current_date' : "current_date - interval '7 days'";

    const [summary] = await query<{
      total_calls: number; avg_duration_seconds: number; booked_calls: number; positive_sentiment: number; inquiring_sentiment: number;
    }>(
      `select count(*)::int as total_calls,
              coalesce(round(avg(duration_seconds)), 0)::int as avg_duration_seconds,
              count(*) filter (where booked = true)::int as booked_calls,
              count(*) filter (where sentiment ilike '%positive%')::int as positive_sentiment,
              count(*) filter (where sentiment ilike '%inquir%')::int as inquiring_sentiment
       from conversations where business_id = $1 and started_at >= ${intervalClause}`,
      [businessId],
    );
    const recentCalls = await query<{
      caller_name: string; caller_phone: string; duration_seconds: number; sentiment: string; booked: boolean;
    }>(
      `select caller_name, caller_phone, duration_seconds, sentiment, booked
       from conversations where business_id = $1 and started_at >= ${intervalClause}
       order by started_at desc limit 5`,
      [businessId],
    );
    return ok({ period, ...summary, recentCalls });
  } catch (error) { return fail(error); }
}

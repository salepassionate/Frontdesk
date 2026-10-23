import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// Data for the dashboard Overview (docs/APP_SPEC.md C1).
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const id = business.id;
    const tz = business.timezone;

    const [details] = await query<{ phone: string; email: string; address: string }>(
      'select phone, email, address from businesses where id = $1', [id],
    );
    const [counts] = await query<Record<string, string>>(
      `select
         (select count(*) from catalog_items where business_id = $1) as catalog_total,
         (select count(*) from catalog_items where business_id = $1 and status = 'active') as catalog_active,
         (select count(*) from conversations where business_id = $1) as conversations,
         (select count(*) from appointments where business_id = $1 and status <> 'cancelled') as bookings,
         (select coalesce(avg(duration_seconds), 0) from conversations where business_id = $1 and duration_seconds is not null) as avg_duration,
         (select count(*) from conversations where business_id = $1 and (started_at at time zone $2)::date = (now() at time zone $2)::date) as calls_today,
         (select count(*) from conversations where business_id = $1 and started_at > now() - interval '7 days') as calls_week,
         (select count(*) from leads where business_id = $1 and status = 'new') as callbacks,
         (select count(*) from agents where business_id = $1 and is_active) as agents_active,
         (select count(*) from agents where business_id = $1) as agents_total,
         (select count(*) from widgets where business_id = $1) as widgets`,
      [id, tz],
    );
    const trend = await query(
      `select to_char(day, 'Mon DD') as label,
         (select count(*) from conversations c where c.business_id = $1 and (c.started_at at time zone $2)::date = day) as calls,
         (select count(*) from appointments a where a.business_id = $1 and (a.created_at at time zone $2)::date = day) as bookings
       from generate_series((now() at time zone $2)::date - 13, (now() at time zone $2)::date, interval '1 day') as day
       order by day`,
      [id, tz],
    );
    const catalog = await query(
      `select id, title, price::float as price, price_type, images[1] as image, is_featured, status
       from catalog_items where business_id = $1 order by is_featured desc, created_at desc limit 8`,
      [id],
    );
    const recentBookings = await query(
      `select id, customer_name, customer_phone, budget, scheduled_at, status
       from appointments where business_id = $1 order by created_at desc limit 5`,
      [id],
    );
    const agents = await query(
      'select id, name, is_active from agents where business_id = $1 order by created_at limit 4', [id],
    );

    const conversations = Number(counts.conversations);
    const bookings = Number(counts.bookings);
    return ok({
      business: { name: business.name, currency: business.currency },
      setup: {
        details: Boolean(details.phone && details.email && details.address),
        missing: [!details.phone && 'phone number', !details.email && 'email address', !details.address && 'address'].filter(Boolean),
        catalog: Number(counts.catalog_total) > 0,
        agent: Number(counts.agents_total) > 0,
        widget: Number(counts.widgets) > 0,
      },
      kpis: {
        catalogItems: Number(counts.catalog_total),
        conversations,
        bookings,
        conversionRate: conversations ? Math.round((bookings / conversations) * 1000) / 10 : 0,
        avgDurationSeconds: Math.round(Number(counts.avg_duration)),
      },
      today: {
        calls: Number(counts.calls_today), week: Number(counts.calls_week), callbacks: Number(counts.callbacks),
        activeAgents: Number(counts.agents_active), availableItems: Number(counts.catalog_active),
      },
      trend: trend.map(row => ({ label: row.label, calls: Number(row.calls), bookings: Number(row.bookings) })),
      catalog: { total: Number(counts.catalog_total), active: Number(counts.catalog_active), items: catalog },
      recentBookings,
      agents: { active: Number(counts.agents_active), total: Number(counts.agents_total), list: agents },
    });
  } catch (error) { return fail(error); }
}

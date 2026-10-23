import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

type HistoryRow = {
  id: string; key: string; customer_name: string; customer_email: string; customer_phone: string;
  service_name: string; interest: string; budget: string; scheduled_at: Date; duration_minutes: number;
  status: string; payment_status: string; amount_paid: number; created_at: Date;
};

// {Customers} (APP_SPEC C12): one profile per email (phone, then name, when a
// booking has no email), built from the business's appointments. "Portal
// Account" = a client account registered with that email.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const rows = await query<HistoryRow>(
      `select id, lower(coalesce(nullif(customer_email::text, ''), nullif(customer_phone, ''), customer_name)) as key,
              customer_name, customer_email::text as customer_email, customer_phone, service_name, interest, budget,
              scheduled_at, duration_minutes, status, payment_status, amount_paid::float as amount_paid, created_at
       from appointments where business_id = $1 order by scheduled_at desc`,
      [business.id],
    );
    const portal = await query<{ email: string; created_at: Date }>(
      `select lower(cp.email::text) as email, cp.created_at from client_profiles cp
       where lower(cp.email::text) in (select distinct lower(customer_email::text) from appointments where business_id = $1)`,
      [business.id],
    );
    const portalSince = new Map(portal.map(row => [row.email, row.created_at]));

    const groups = new Map<string, HistoryRow[]>();
    for (const row of rows) groups.set(row.key, [...(groups.get(row.key) ?? []), row]);

    const customers = [...groups.entries()].map(([key, history]) => {
      // History is newest-first, so the first row holds the latest details.
      const latest = history[0];
      const lastVisit = history.find(item => item.status === 'completed')?.scheduled_at ?? null;
      return {
        key,
        name: latest.customer_name,
        email: history.find(item => item.customer_email)?.customer_email ?? '',
        phone: history.find(item => item.customer_phone)?.customer_phone ?? '',
        interest: history.find(item => item.interest)?.interest || latest.service_name,
        budgets: [...new Set(history.map(item => item.budget).filter(Boolean))],
        portalSince: portalSince.get(latest.customer_email.toLowerCase()) ?? null,
        appointments: history.length,
        completed: history.filter(item => item.status === 'completed').length,
        pending: history.filter(item => item.status === 'pending').length,
        paid: history.reduce((sum, item) => sum + item.amount_paid, 0),
        lastVisit,
        history: history.map(item => ({
          id: item.id, scheduled_at: item.scheduled_at, service_name: item.service_name,
          duration_minutes: item.duration_minutes, status: item.status, payment_status: item.payment_status,
          amount_paid: item.amount_paid,
        })),
      };
    });

    return ok({
      customers,
      stats: {
        totalClients: customers.length,
        portalAccounts: customers.filter(customer => customer.portalSince).length,
        totalAppointments: rows.length,
        totalRevenue: rows.reduce((sum, row) => sum + row.amount_paid, 0),
      },
      currency: business.currency,
      timezone: business.timezone,
    });
  } catch (error) { return fail(error); }
}

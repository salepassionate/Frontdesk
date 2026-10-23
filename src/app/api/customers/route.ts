import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

type HistoryRow = {
  id: string; key: string; customer_name: string; customer_email: string; customer_phone: string;
  service_name: string; interest: string; budget: string; scheduled_at: Date; duration_minutes: number;
  status: string; payment_status: string; amount_paid: number; created_at: Date;
};

// {Customers} (APP_SPEC C12): one profile per email (phone, then name, when a
// booking has no email), built from the business's appointments, plus the
// customers the sales pipeline knows (Telegram buyers, orders) that have no
// appointment. "Portal Account" = a client account registered with that email.
type PipelineRow = {
  id: string; name: string; email: string; phone: string; interest: string; stage: string; last_activity_at: Date;
};
type OrderRow = {
  id: string; customer_id: string | null; telegram_chat_id: string | null; order_number: string | number; status: string;
  total: number; created_at: Date;
};
const PAID_ORDER = ['approved', 'fulfilled'];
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

    // Sales-pipeline customers (Telegram buyers, orders): shown with their orders as history.
    const known = await query<PipelineRow>(
      `select id, name, email::text as email, phone, interest, stage, last_activity_at
       from customers where business_id = $1 order by last_activity_at desc`,
      [business.id],
    );
    const orders = await query<OrderRow>(
      `select id, customer_id, telegram_chat_id::text as telegram_chat_id, order_number, status, total::float as total, created_at
       from sales_orders where business_id = $1 and status <> 'draft' order by created_at desc`,
      [business.id],
    );
    const stageLabels = new Map((await query<{ key: string; label: string }>(
      'select key, label from business_stages($1)', [business.id])).map(row => [row.key, row.label]));
    const appointmentKeys = new Set(groups.keys());
    const fromPipeline = known
      .filter(row => !appointmentKeys.has((row.email || row.phone || row.name).toLowerCase()))
      .map(row => {
        const mine = orders.filter(order => order.customer_id === row.id);
        const paid = mine.filter(order => PAID_ORDER.includes(order.status));
        return {
          key: `pipeline:${row.id}`,
          name: row.name || row.phone || 'Customer',
          email: row.email, phone: row.phone, interest: row.interest, budgets: [] as string[], portalSince: null,
          appointments: 0, completed: paid.length, pending: mine.filter(order => order.status === 'pending_review').length,
          paid: paid.reduce((sum, order) => sum + order.total, 0), lastVisit: (mine[0]?.created_at ?? null) as Date | null, // newest order
          stage: stageLabels.get(row.stage) ?? row.stage, orders: mine.length,
          history: mine.map(order => ({
            id: order.id, scheduled_at: order.created_at, service_name: `Order #${order.order_number}`, duration_minutes: 0,
            status: order.status, payment_status: PAID_ORDER.includes(order.status) ? 'paid' : 'unpaid',
            amount_paid: PAID_ORDER.includes(order.status) ? order.total : 0, order: true,
          })),
        };
      });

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
        stage: '', orders: 0,
        history: history.map(item => ({
          id: item.id, scheduled_at: item.scheduled_at, service_name: item.service_name,
          duration_minutes: item.duration_minutes, status: item.status, payment_status: item.payment_status,
          amount_paid: item.amount_paid,
        })),
      };
    });

    const everyone = [...customers, ...fromPipeline];
    return ok({
      customers: everyone,
      stats: {
        totalClients: everyone.length,
        portalAccounts: customers.filter(customer => customer.portalSince).length,
        totalAppointments: rows.length,
        totalOrders: orders.length,
        totalRevenue: rows.reduce((sum, row) => sum + row.amount_paid, 0)
          + orders.filter(order => PAID_ORDER.includes(order.status)).reduce((sum, order) => sum + order.total, 0),
      },
      currency: business.currency,
      timezone: business.timezone,
    });
  } catch (error) { return fail(error); }
}

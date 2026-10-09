import { HttpError, fail, ok, readJson, requireAdmin } from '@/lib/api-server';
import { query } from '@/lib/db';
import { activeBlock, decideAppeal, suspendUser, unsuspendUser } from '@/lib/suspension';

type Params = { params: Promise<{ resource: string; id: string }> };

const uuid = (id: string) => { if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Not found.'); };

/** Admin detail pages: users/{id} (G2) and businesses/{id} (G3). */
export async function GET(_request: Request, { params }: Params) {
  try {
    await requireAdmin();
    const { resource, id } = await params;
    uuid(id);
    if (resource === 'users') {
      const [user] = await query(
        `select id, email::text as email, full_name, status, email_verified, created_at, last_sign_in_at from users where id = $1`, [id],
      );
      if (!user) throw new HttpError(404, 'User not found.');
      const [business] = await query<{ id: string }>(
        `select id, name, email, phone, city, state, plan, is_active from businesses where owner_id = $1`, [id],
      );
      const businessId = business?.id ?? null;
      const [stats] = businessId ? await query(
        `select (select count(*)::int from conversations where business_id = $1) as calls,
                (select coalesce(avg(duration_seconds), 0)::int from conversations where business_id = $1 and duration_seconds is not null) as avg_duration,
                (select count(*)::int from appointments where business_id = $1 and status <> 'cancelled') as booked,
                (select coalesce(sum(amount_paid), 0)::float from appointments where business_id = $1) as revenue,
                (select count(*)::int from conversations where business_id = $1 and sentiment = 'positive') as positive`,
        [businessId],
      ) : [null];
      const calls = businessId ? await query(
        `select id, status, duration_seconds, sentiment, booked, started_at from conversations where business_id = $1 order by started_at desc limit 10`, [businessId],
      ) : [];
      const appointments = businessId ? await query(
        `select id, customer_name, scheduled_at, status, amount_paid::float as amount_paid from appointments where business_id = $1 order by scheduled_at desc limit 10`, [businessId],
      ) : [];
      return ok({ user, business: business ?? null, stats, calls, appointments, block: await activeBlock(id) });
    }
    if (resource === 'businesses') {
      const [business] = await query(
        `select b.id, b.name, b.slug, b.email, b.phone, b.city, b.state, b.address, b.website, b.timezone, b.plan, b.is_active, b.created_at,
                b.owner_id, u.email::text as owner_email, u.status as owner_status
         from businesses b join users u on u.id = b.owner_id where b.id = $1`, [id],
      );
      if (!business) throw new HttpError(404, 'Business not found.');
      const [subscription] = await query(
        `select plan, status, period_start, period_end from subscriptions where business_id = $1 and kind = 'plan' order by created_at desc limit 1`, [id],
      );
      const agents = await query('select id, name, voice, language, is_active from agents where business_id = $1 order by created_at', [id]);
      const calls = await query(
        `select id, caller_name, status, duration_seconds, booked, started_at from conversations where business_id = $1 order by started_at desc limit 10`, [id],
      );
      return ok({ business, subscription: subscription ?? null, agents, calls });
    }
    throw new HttpError(404, 'Not found.');
  } catch (error) { return fail(error); }
}

/**
 * Admin actions:
 *   users/{id}      { action: 'suspend', internalReason, userMessage, sendEmail } | { action: 'unsuspend' }
 *   businesses/{id} { action: 'deactivate' | 'activate' }
 *   appeals/{id}    { decision: 'approved' | 'denied' | 'info_requested', response }
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const admin = await requireAdmin();
    const { resource, id } = await params;
    uuid(id);
    const body = await readJson(request);
    if (resource === 'users' && body.action === 'suspend') {
      await suspendUser(admin.id, id, {
        internalReason: String(body.internalReason ?? ''), userMessage: String(body.userMessage ?? ''), sendEmail: body.sendEmail !== false,
      });
      return ok({ status: 'suspended' });
    }
    if (resource === 'users' && body.action === 'unsuspend') {
      await unsuspendUser(id);
      return ok({ status: 'active' });
    }
    if (resource === 'businesses' && (body.action === 'deactivate' || body.action === 'activate')) {
      const rows = await query('update businesses set is_active = $1, updated_at = now() where id = $2 returning id', [body.action === 'activate', id]);
      if (!rows.length) throw new HttpError(404, 'Business not found.');
      return ok({ is_active: body.action === 'activate' });
    }
    if (resource === 'appeals' && ['approved', 'denied', 'info_requested'].includes(body.decision)) {
      await decideAppeal(id, body.decision, String(body.response ?? ''));
      return ok({ status: body.decision });
    }
    throw new HttpError(400, 'Unknown action.');
  } catch (error) { return fail(error); }
}

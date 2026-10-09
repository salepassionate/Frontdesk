import type { PoolClient } from 'pg';
import { query } from './db';
import { PLANS, type PlanId } from '@/constants';

// Server-only. Paid plans (APP_SPEC C19, §9, Flow 16): 30-day periods paid
// on the platform Stripe account. The booking limit itself is a database
// trigger (enforce_booking_limit); the agent limit is in lib/agents.ts. Expiry
// back to Free happens in findBusiness (lib/api-server.ts).

export type PlanState = {
  plan: PlanId; status: 'active' | 'canceled' | 'free'; periodStart: string | null; periodEnd: string | null;
  agents: number; bookings: number; limits: { agents: number | null; bookings: number | null };
};

export async function planState(businessId: string, plan: PlanId): Promise<PlanState> {
  const [subscription] = plan === 'free' ? [] : await query<{ status: 'active' | 'canceled'; period_start: string; period_end: string }>(
    `select status, period_start, period_end from subscriptions
     where business_id = $1 and kind = 'plan' and plan = $2 and period_end > now() order by period_start desc limit 1`,
    [businessId, plan],
  );
  const [counts] = await query<{ agents: number; bookings: number }>(
    `select (select count(*)::int from agents where business_id = $1) as agents,
            (select count(*)::int from appointments where business_id = $1 and status <> 'cancelled'
               and ($2::timestamptz is null or created_at >= $2)) as bookings`,
    [businessId, subscription?.period_start ?? null],
  );
  const limit = (value: number) => (Number.isFinite(value) ? value : null);
  return {
    plan, status: plan === 'free' ? 'free' : subscription?.status ?? 'active',
    periodStart: subscription?.period_start ?? null, periodEnd: subscription?.period_end ?? null,
    agents: counts.agents, bookings: counts.bookings,
    limits: { agents: limit(PLANS[plan].agents), bookings: limit(PLANS[plan].bookings) },
  };
}

/** After a verified payment (or the local test checkout): switch plan, start a 30-day period. */
export async function activatePlan(client: PoolClient, businessId: string, plan: Exclude<PlanId, 'free'>, payment: { amount: number; intentId: string; note: string }) {
  await client.query(`update subscriptions set status = 'canceled' where business_id = $1 and kind = 'plan' and status = 'active'`, [businessId]);
  await client.query(
    `insert into subscriptions (business_id, kind, plan, status, amount, stripe_subscription_id) values ($1, 'plan', $2, 'active', $3, $4)`,
    [businessId, plan, PLANS[plan].price, payment.intentId],
  );
  await client.query('update businesses set plan = $1, updated_at = now() where id = $2', [plan, businessId]);
  await client.query(
    `insert into payments (business_id, kind, amount, currency, stripe_payment_intent_id, description) values ($1, 'plan', $2, 'USD', $3, $4)`,
    [businessId, payment.amount, payment.intentId, payment.note],
  );
}

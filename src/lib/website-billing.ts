import type { PoolClient } from 'pg';
import { WEBSITE_BUILDER_PRICE } from '@/constants';

// Server-only. Activating the $29/month Website Builder subscription and
// publishing the site (APP_SPEC Flow 18). Called after a verified platform
// Stripe payment, or by the local test checkout (amount 0, no charge).
export async function activateWebsite(client: PoolClient, businessId: string, payment: { amount: number; intentId: string; note: string }) {
  await client.query(
    `update agency_websites set is_published = true, subscription_status = 'active',
       subscription_period_end = greatest(coalesce(subscription_period_end, now()), now()) + interval '30 days', updated_at = now()
     where business_id = $1`,
    [businessId],
  );
  await client.query(
    `insert into subscriptions (business_id, kind, plan, status, amount, stripe_subscription_id)
     values ($1, 'website', 'website', 'active', $2, $3)`,
    [businessId, WEBSITE_BUILDER_PRICE, payment.intentId],
  );
  await client.query(
    `insert into payments (business_id, kind, amount, currency, stripe_payment_intent_id, description)
     values ($1, 'website', $2, 'USD', $3, $4)`,
    [businessId, payment.amount, payment.intentId, payment.note],
  );
}

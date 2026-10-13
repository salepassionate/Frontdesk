import type { PoolClient } from 'pg';
import { WEBSITE_BUILDER_PRICE } from '@/constants';

// Server-only. Activating the monthly Website Builder subscription and
// publishing the site (APP_SPEC Flow 18). Called after a verified platform
// Chapa payment, or by the local test checkout (amount 0, no charge).
export async function activateWebsite(client: PoolClient, businessId: string, payment: { amount: number; currency: string; ref: string; note: string }) {
  await client.query(
    `update agency_websites set is_published = true, subscription_status = 'active',
       subscription_period_end = greatest(coalesce(subscription_period_end, now()), now()) + interval '30 days', updated_at = now()
     where business_id = $1`,
    [businessId],
  );
  await client.query(
    `insert into subscriptions (business_id, kind, plan, status, amount, payment_ref)
     values ($1, 'website', 'website', 'active', $2, $3)`,
    [businessId, WEBSITE_BUILDER_PRICE, payment.ref],
  );
  await client.query(
    `insert into payments (business_id, kind, amount, currency, payment_ref, description)
     values ($1, 'website', $2, $3, $4, $5)`,
    [businessId, payment.amount, payment.currency, payment.ref, payment.note],
  );
}

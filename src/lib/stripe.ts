import Stripe from 'stripe';
import { decryptSecret } from './crypto';
import { query } from './db';

// Server-only. Client payments (deposits, purchases) go to the business's own
// Stripe account, using the keys saved in Settings › Stripe (APP_SPEC Flow 5).
// Test keys (pk_test_/sk_test_) work with Stripe's test cards; no real money.

export async function tenantStripe(businessId: string) {
  const [row] = await query<{ stripe_publishable_key: string; stripe_secret_key: string }>(
    'select stripe_publishable_key, stripe_secret_key from businesses where id = $1', [businessId],
  );
  const secret = row ? decryptSecret(row.stripe_secret_key) : '';
  if (!row?.stripe_publishable_key || !secret) return null;
  return { stripe: new Stripe(secret), publishableKey: row.stripe_publishable_key };
}

/** Amount in the currency's smallest unit (zero-decimal currencies stay whole). */
const ZERO_DECIMAL = ['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'];

export function toMinorUnits(amount: number, currency: string) {
  return Math.round(ZERO_DECIMAL.includes(currency.toUpperCase()) ? amount : amount * 100);
}

export function fromMinorUnits(amount: number, currency: string) {
  return ZERO_DECIMAL.includes(currency.toUpperCase()) ? amount : amount / 100;
}

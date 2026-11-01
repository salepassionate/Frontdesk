import { decryptSecret } from './crypto';
import { query } from './db';

// Server-only. Chapa hosted checkout (https://developer.chapa.co): we create a
// transaction, send the customer to Chapa's page (telebirr, CBE Birr, cards…),
// and on return ask Chapa for the real status — the browser is never trusted.
// Test keys (CHASECK_TEST-…) only take Chapa's test cards and phone numbers.

const API = 'https://api.chapa.co/v1';

/** Currencies Chapa accepts. */
export const CHAPA_CURRENCIES = ['ETB', 'USD'];

/** Client payments go to the business's own Chapa account (Settings › Chapa). */
export async function tenantChapaKey(businessId: string) {
  const [row] = await query<{ chapa_secret_key: string }>('select chapa_secret_key from businesses where id = $1', [businessId]);
  return row ? decryptSecret(row.chapa_secret_key) || null : null;
}

/** Plan upgrades and the Website Builder go to the platform's Chapa account. */
export function platformChapaKey() {
  return process.env.CHAPA_SECRET_KEY?.trim() || null;
}

/** Whether the business's own Chapa account is connected - never the key itself. */
export async function getChapaStatus(businessId: string) {
  const [row] = await query<{ is_connected: boolean }>(
    `select (chapa_secret_key is not null and chapa_secret_key <> '') as is_connected
     from businesses where id = $1`,
    [businessId],
  );
  return { isConnected: Boolean(row?.is_connected) };
}

/**
 * Local testing without any Chapa account: DEV_FREE_CHECKOUT=1 lets platform
 * purchases (website, plans) complete without payment. Never in production.
 */
export const devFreeCheckout = () => process.env.NODE_ENV !== 'production' && process.env.DEV_FREE_CHECKOUT === '1';

export class ChapaError extends Error {}

async function call(secretKey: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.status !== 'success') {
    // Chapa reports validation problems as { message: { field: [reason] } }.
    const message = typeof body.message === 'string' ? body.message
      : body.message && typeof body.message === 'object' ? Object.values(body.message).flat().join(' ')
        : `Chapa returned HTTP ${response.status}`;
    throw new ChapaError(message);
  }
  return body.data;
}

/** Chapa only takes Ethiopian mobile numbers written 09xxxxxxxx or 07xxxxxxxx. */
function chapaPhone(phone: string) {
  const digits = phone.replace(/\D/g, '').replace(/^251(?=[79]\d{8}$)/, '0');
  return /^0[79]\d{8}$/.test(digits) ? digits : undefined;
}

/** Customization text: title ≤ 16 chars; description letters, digits, - _ . and spaces. */
const plain = (text: string, max: number) => text.replace(/[^\p{L}\p{N}\s._-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export async function initializeTransaction(secretKey: string, input: {
  txRef: string; amount: number; currency: string; email?: string; name?: string; phone?: string;
  title: string; description: string; returnUrl: string; callbackUrl?: string;
}) {
  const [firstName, ...rest] = (input.name ?? '').trim().split(/\s+/);
  const data = await call(secretKey, '/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      tx_ref: input.txRef,
      amount: input.amount.toFixed(2),
      currency: input.currency,
      email: input.email || undefined,
      first_name: firstName || undefined,
      last_name: rest.join(' ') || undefined,
      phone_number: chapaPhone(input.phone ?? ''),
      return_url: input.returnUrl,
      callback_url: input.callbackUrl,
      customization: { title: plain(input.title, 16), description: plain(input.description, 100) },
    }),
  });
  return String(data.checkout_url);
}

export type VerifiedTransaction = { status: string; amount: number; currency: string; txRef: string };

/** Ask Chapa for a transaction's real state. Unknown/abandoned ones come back as "pending". */
export async function verifyTransaction(secretKey: string, txRef: string): Promise<VerifiedTransaction> {
  try {
    const data = await call(secretKey, `/transaction/verify/${encodeURIComponent(txRef)}`);
    return { status: String(data.status), amount: Number(data.amount), currency: String(data.currency), txRef: String(data.tx_ref) };
  } catch (error) {
    if (error instanceof ChapaError) {
      console.warn(`Chapa verify ${txRef}: ${error.message}`);
      return { status: 'pending', amount: 0, currency: '', txRef };
    }
    throw error;
  }
}

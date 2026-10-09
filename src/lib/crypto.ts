import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Server-only AES-256-GCM for secrets stored in the database (tenant Stripe
// secret keys). The key comes from SECRETS_KEY; development falls back to a
// key derived from DATABASE_URL so local setups work without extra config.

function key() {
  const source = process.env.SECRETS_KEY || (process.env.NODE_ENV !== 'production' ? process.env.DATABASE_URL : '');
  if (!source) throw new Error('SECRETS_KEY is not set.');
  return createHash('sha256').update(source).digest();
}

export function encryptSecret(plain: string) {
  if (!plain) return '';
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join(':');
}

export function decryptSecret(stored: string) {
  if (!stored) return '';
  const [version, iv, tag, data] = stored.split(':');
  if (version !== 'v1') throw new Error('Unknown secret format.');
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}

/** Signed, expiring token for links in emails (e.g. "Confirm your email"). */
export function signToken(purpose: string, subject: string, ttlSeconds: number) {
  const payload = Buffer.from(JSON.stringify({ p: purpose, s: subject, e: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url');
  const mac = createHmac('sha256', key()).update(payload).digest('base64url');
  return `${payload}.${mac}`;
}

/** The token's subject when the signature, purpose and expiry check out; otherwise null. */
export function verifyToken(purpose: string, token: string) {
  const [payload, mac] = token.split('.');
  if (!payload || !mac) return null;
  const expected = createHmac('sha256', key()).update(payload).digest();
  const given = Buffer.from(mac, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.p === purpose && typeof data.s === 'string' && data.e > Date.now() / 1000 ? data.s as string : null;
  } catch {
    return null;
  }
}

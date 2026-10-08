import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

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

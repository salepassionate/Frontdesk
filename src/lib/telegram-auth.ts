import crypto from 'node:crypto';
import type { PoolClient } from 'pg';
import { transaction } from './db';
import { createBusiness } from './business';
import { HttpError } from './api-server';

export type TelegramAuthData = {
  id: string | number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: string | number;
  hash: string;
};

/**
 * Validates the Telegram Login Widget data using HMAC-SHA256.
 * Official specification: https://core.telegram.org/widgets/login#checking-authorization
 */
export function verifyTelegramLoginData(data: Record<string, string>, botToken: string): boolean {
  if (!data.hash || !botToken) return false;

  const checkHash = data.hash;
  const filtered = { ...data };
  delete filtered.hash;

  // 1. Sort keys alphabetically
  const dataCheckString = Object.keys(filtered)
    .sort()
    .map(key => `${key}=${filtered[key]}`)
    .join('\n');

  // 2. Secret key is SHA256(botToken)
  const secretKey = crypto.createHash('sha256').update(botToken).digest();

  // 3. HMAC-SHA256(secretKey, dataCheckString)
  const hmac = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  // 4. Constant-time comparison
  try {
    const calculated = Buffer.from(hmac, 'hex');
    const expected = Buffer.from(checkHash, 'hex');
    if (calculated.length !== expected.length) return false;
    if (!crypto.timingSafeEqual(calculated, expected)) return false;
  } catch {
    return false;
  }

  // 5. Reject stale payloads — a valid signature never expires on its own, so without this a
  // captured login URL (browser history, a proxy log, a shared link) could be replayed forever.
  const authDate = Number(data.auth_date);
  if (!Number.isFinite(authDate)) return false;
  const ageSeconds = Date.now() / 1000 - authDate;
  return ageSeconds >= 0 && ageSeconds <= 86400;
}

/**
 * Processes Telegram Sign-In, finding or creating the user and their business tenant.
 */
export async function handleTelegramSignIn(profile: TelegramAuthData) {
  const telegramId = Number(profile.id);
  const username = (profile.username || '').trim();
  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ').trim() || username || 'Telegram Owner';
  const email = (username ? `${username}@telegram.user` : `tg_${telegramId}@telegram.user`).toLowerCase();
  const avatarUrl = profile.photo_url || '';

  return transaction(async (client: PoolClient) => {
    // 1. Look up existing user by telegram_id or by generated email
    const { rows: existing } = await client.query<{
      id: string;
      email: string;
      full_name: string;
      status: 'active' | 'suspended';
      telegram_id: string | null;
    }>(
      'SELECT id, email, full_name, status, telegram_id FROM users WHERE telegram_id = $1 OR email = $2 LIMIT 1',
      [telegramId, email]
    );

    if (existing.length > 0) {
      const user = existing[0];
      if (user.status === 'suspended') {
        throw new HttpError(403, 'Your account is suspended.');
      }

      // Update telegram_id and last sign in
      await client.query(
        `UPDATE users 
         SET telegram_id = $1, telegram_username = $2,
             avatar_url = CASE WHEN avatar_url = '' THEN $3 ELSE avatar_url END,
             last_sign_in_at = now()
         WHERE id = $4`,
        [telegramId, username || null, avatarUrl, user.id]
      );

      return { user, isNew: false };
    }

    // 2. New user: insert user record with auth_provider = 'telegram'
    const { rows: created } = await client.query<{
      id: string;
      email: string;
      full_name: string;
      status: 'active' | 'suspended';
    }>(
      `INSERT INTO users (
        email, password_hash, full_name, telegram_id, telegram_username,
        auth_provider, email_verified, avatar_url, last_sign_in_at
      ) VALUES ($1, '', $2, $3, $4, 'telegram', true, $5, now())
      RETURNING id, email, full_name, status`,
      [email, fullName, telegramId, username || null, avatarUrl]
    );

    const newUser = created[0];

    // Automatically create a tenant business
    await createBusiness(client, newUser.id, `${fullName}'s Business`, 'other', email);

    return { user: newUser, isNew: true };
  });
}

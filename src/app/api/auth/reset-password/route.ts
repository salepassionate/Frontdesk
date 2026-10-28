import { fail, HttpError, ok, readJson } from '@/lib/api-server';
import { hashPassword, startSession } from '@/lib/auth';
import { verifyToken } from '@/lib/crypto';
import { query } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { token, password } = await readJson(request);
    const rawToken = String(token ?? '').trim();
    const newPassword = String(password ?? '');

    if (!rawToken) throw new HttpError(400, 'Reset token is required.');
    if (newPassword.length < 8 || newPassword.length > 128) {
      throw new HttpError(400, 'Password must be between 8 and 128 characters.');
    }

    const userId = verifyToken('reset-password', rawToken);
    if (!userId) {
      throw new HttpError(400, 'This password reset link has expired or is invalid. Please request a new one.');
    }

    const [user] = await query<{ id: string; status: string }>(
      'select id, status from users where id = $1',
      [userId],
    );

    if (!user || user.status === 'suspended') {
      throw new HttpError(400, 'Account not available or suspended.');
    }

    const passwordHash = await hashPassword(newPassword);

    // Update password, clear older sessions, and start fresh session
    await query('update users set password_hash = $1 where id = $2', [passwordHash, userId]);
    await query('delete from sessions where user_id = $1', [userId]);
    await startSession(userId);

    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}

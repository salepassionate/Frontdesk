import { hashPassword, startSession } from '@/lib/auth';
import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { query } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { email, password } = await readJson(request);
    const address = String(email ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) throw new HttpError(400, 'Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw new HttpError(400, 'Password must be 12 to 128 characters.');
    const existing = await query('select 1 from users where email = $1', [address]);
    if (existing.length) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
    const [user] = await query<{ id: string }>(
      'insert into users (email, password_hash) values ($1, $2) returning id',
      [address, await hashPassword(password)],
    );
    await startSession(user.id);
    return ok({ ok: true }, 201);
  } catch (error) { return fail(error); }
}

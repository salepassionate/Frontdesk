import { hashPassword, startSession } from '@/lib/auth';
import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { createBusiness } from '@/lib/business';
import { query, transaction } from '@/lib/db';

// Business sign-up: creates the owner account and its business in one step.
// Email verification arrives with the email phase; until then accounts are usable at once.
export async function POST(request: Request) {
  try {
    const { fullName, businessName, email, password, industry, timezone } = await readJson(request);
    const address = String(email ?? '').trim();
    const name = String(businessName ?? '').trim();
    const owner = String(fullName ?? '').trim();
    if (owner.length < 2 || owner.length > 80) throw new HttpError(400, 'Your name must be 2 to 80 characters.');
    if (name.length < 2 || name.length > 80) throw new HttpError(400, 'Business name must be 2 to 80 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) throw new HttpError(400, 'Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new HttpError(400, 'Password must be at least 8 characters.');
    const existing = await query('select 1 from users where email = $1', [address]);
    if (existing.length) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
    const passwordHash = await hashPassword(password);
    const userId = await transaction(async client => {
      const { rows } = await client.query<{ id: string }>(
        'insert into users (email, password_hash, full_name) values ($1, $2, $3) returning id',
        [address, passwordHash, owner],
      );
      await createBusiness(client, rows[0].id, name, String(industry ?? 'other'), address, String(timezone ?? ''));
      return rows[0].id;
    });
    await startSession(userId);
    return ok({ ok: true }, 201);
  } catch (error) { return fail(error); }
}

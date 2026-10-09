import { hashPassword } from '@/lib/auth';
import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/verification';

// Client portal registration (docs/APP_SPEC.md B4). Bookings made earlier with the
// same email show up in the portal automatically because they are matched by email.
// The account opens after the "Confirm your email address" link is clicked.
export async function POST(request: Request) {
  try {
    const { fullName, email, password } = await readJson(request);
    const name = String(fullName ?? '').trim();
    const address = String(email ?? '').trim();
    if (name.length < 2 || name.length > 80) throw new HttpError(400, 'Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) throw new HttpError(400, 'Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new HttpError(400, 'Password must be at least 8 characters.');
    const existing = await query('select 1 from users where email = $1', [address]);
    if (existing.length) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
    const passwordHash = await hashPassword(password);
    const userId = await transaction(async client => {
      const { rows } = await client.query<{ id: string }>(
        'insert into users (email, password_hash, full_name) values ($1, $2, $3) returning id',
        [address, passwordHash, name],
      );
      await client.query('insert into client_profiles (user_id, full_name, email) values ($1, $2, $3)', [rows[0].id, name, address]);
      return rows[0].id;
    });
    await sendVerificationEmail(userId);
    return ok({ ok: true, email: address }, 201);
  } catch (error) { return fail(error); }
}

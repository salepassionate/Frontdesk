import { NextResponse } from 'next/server';
import { currentUser, isAdmin, type User } from './auth';
import { query } from './db';
import { errorMessage } from './errors';

// Server-only helpers shared by API routes. Tenant isolation lives here:
// every business record is reached through the signed-in owner's business.

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(error: unknown) {
  if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
  // Postgres constraint/trigger violations are user-correctable input problems.
  const pgCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  // 22P02: malformed value such as a bad uuid in the URL.
  const status = pgCode.startsWith('23') || pgCode === 'P0001' || pgCode === '22P02' ? 400 : 500;
  if (status === 500) console.error(error);
  return NextResponse.json({ error: errorMessage(error) }, { status });
}

export async function readJson(request: Request) {
  try { return await request.json(); }
  catch { throw new HttpError(400, 'Invalid request body.'); }
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Please sign in again.');
  if (user.status === 'suspended') throw new HttpError(403, 'Your account is suspended.');
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdmin(user)) throw new HttpError(403, 'Admin access required.');
  return user;
}

export type BusinessRow = {
  id: string; name: string; slug: string; industry_id: string; plan: 'free' | 'pro' | 'business';
  timezone: string; currency: string; is_active: boolean;
};

export async function findBusiness(userId: string): Promise<BusinessRow | null> {
  // A paid plan whose period has ended falls back to Free before anything reads it.
  await query(
    `update businesses b set plan = 'free', updated_at = now()
     where b.owner_id = $1 and b.plan <> 'free' and not exists (
       select 1 from subscriptions s where s.business_id = b.id and s.kind = 'plan' and s.plan = b.plan and s.period_end > now())`,
    [userId],
  );
  const rows = await query<BusinessRow>(
    'select id, name, slug, industry_id, plan, timezone, currency, is_active from businesses where owner_id = $1',
    [userId],
  );
  return rows[0] ?? null;
}

export async function requireBusiness(user: User): Promise<BusinessRow> {
  const business = await findBusiness(user.id);
  if (!business) throw new HttpError(404, 'Set up your business first.');
  return business;
}

import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { currentUser, isAdmin, type User } from './auth';
import { query } from './db';
import { errorMessage } from './errors';
import type { IndustryTerms, Role } from '@/constants';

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

/**
 * For routes called machine-to-machine (no signed-in session) by the Python receptionist,
 * authenticated with the shared INTERNAL_API_SECRET (x-internal-secret header) instead of a
 * cookie. The caller passes business_id explicitly in its own payload; there's no per-request
 * role check here, the same trust boundary /api/internal/events already uses.
 */
export function requireInternalSecret(request: Request) {
  const expected = process.env.INTERNAL_API_SECRET ?? '';
  const given = request.headers.get('x-internal-secret') ?? '';
  if (!expected || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    throw new HttpError(401, 'Unauthorized.');
  }
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Validates a UUID-shaped field in an internal-route body; throws a clear 400 otherwise. */
export function requireUuid(value: unknown, label: string): string {
  const id = String(value ?? '');
  if (!UUID.test(id)) throw new HttpError(400, `Invalid ${label}.`);
  return id;
}

export type BusinessRow = {
  id: string; name: string; slug: string; industry_id: string; plan: 'free' | 'pro' | 'business';
  timezone: string; currency: string; is_active: boolean;
  /** The signed-in person's role here; member_id is their business_members row (null for the owner). */
  role: Role; member_id: string | null;
  custom_terms?: Partial<IndustryTerms>;
};

const BUSINESS_COLUMNS = 'b.id, b.name, b.slug, b.industry_id, b.plan, b.timezone, b.currency, b.is_active, b.custom_terms';

/**
 * The business the user works in: the one they own, otherwise the one they are an
 * active staff member of (db/staff.sql). Staff lose access while the business is
 * switched off or their own account is suspended.
 */
export async function findBusiness(userId: string): Promise<BusinessRow | null> {
  // A paid plan whose period has ended falls back to Free before anything reads it.
  await query(
    `update businesses b set plan = 'free', updated_at = now()
     where b.owner_id = $1 and b.plan <> 'free' and not exists (
       select 1 from subscriptions s where s.business_id = b.id and s.kind = 'plan' and s.plan = b.plan and s.period_end > now())`,
    [userId],
  );
  const [owned] = await query<BusinessRow>(
    `select ${BUSINESS_COLUMNS}, 'owner' as role, null::uuid as member_id from businesses b where b.owner_id = $1`,
    [userId],
  );
  if (owned) return owned;
  const [member] = await query<BusinessRow>(
    `select ${BUSINESS_COLUMNS}, m.role, m.id as member_id
     from business_members m join businesses b on b.id = m.business_id join users u on u.id = m.user_id
     where m.user_id = $1 and m.is_active and b.is_active and u.status = 'active'`,
    [userId],
  );
  return member ?? null;
}

/**
 * The signed-in user's business, refused unless their role is allowed. Secure by
 * default: without `roles` only the owner and managers get through; routes a
 * salesperson needs opt in, and owner-only operations pass ['owner'].
 */
export async function requireBusiness(user: User, opts: { roles?: Role[] } = {}): Promise<BusinessRow> {
  const business = await findBusiness(user.id);
  if (!business) throw new HttpError(404, 'Set up your business first.');
  if (!(opts.roles ?? ['owner', 'manager']).includes(business.role)) {
    throw new HttpError(403, "Your role can't do this. Ask the shop owner.");
  }
  return business;
}

export const SALES_ROLES: Role[] = ['owner', 'manager', 'sales'];
export const OWNER_ONLY: Role[] = ['owner'];

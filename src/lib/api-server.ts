import { NextResponse } from 'next/server';
import { currentUser, type User } from './auth';
import { query } from './db';
import { errorMessage } from './errors';
import type { Appointment, Business, Service } from './booking';

// Server-only helpers shared by the API routes. Tenant isolation lives here:
// every record is reached through the signed-in owner's business.

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(error: unknown) {
  if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
  // Postgres check/trigger violations are user-correctable input problems.
  const pgCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const status = pgCode.startsWith('23') || pgCode === 'P0001' ? 400 : 500;
  if (status === 500) console.error(error);
  return NextResponse.json({ error: errorMessage(error) }, { status });
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Please sign in again.');
  return user;
}

export async function requireBusinessId(user: User): Promise<string> {
  const rows = await query<{ id: string }>('select id from businesses where owner_id = $1', [user.id]);
  if (!rows[0]) throw new HttpError(404, 'Set up your business first.');
  return rows[0].id;
}

export async function readJson(request: Request) {
  try { return await request.json(); }
  catch { throw new HttpError(400, 'Invalid request body.'); }
}

const iso = (value: Date | string) => new Date(value).toISOString();

export const businessColumns = `id, name, industry, timezone, currency, phone, opening_hours,
  ai_enabled, ai_greeting, ai_personality, ai_faqs, ai_transfer_contacts`;

export function toBusiness(row: Record<string, unknown>): Business {
  return row as unknown as Business;
}

export function toService(row: Record<string, unknown>): Service {
  return { ...(row as unknown as Service), price: Number(row.price) };
}

export function toAppointment(row: Record<string, unknown>): Appointment {
  const appointment = row as unknown as Appointment & { created_at?: unknown };
  delete appointment.created_at;
  return { ...appointment, starts_at: iso(row.starts_at as Date), ends_at: iso(row.ends_at as Date) };
}

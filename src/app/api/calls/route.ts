import { fail, ok, requireBusinessId, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Most recent AI receptionist calls for the signed-in owner's business.
export async function GET() {
  try {
    const businessId = await requireBusinessId(await requireUser());
    const rows = await query<Record<string, unknown>>(
      `select id, caller_phone, started_at, ended_at, duration_seconds, outcomes, transcript
       from calls where business_id = $1 order by started_at desc limit 100`,
      [businessId],
    );
    return ok({
      calls: rows.map(row => ({
        ...row,
        started_at: new Date(row.started_at as string).toISOString(),
        ended_at: row.ended_at ? new Date(row.ended_at as string).toISOString() : null,
        duration_seconds: row.duration_seconds === null ? null : Number(row.duration_seconds),
      })),
    });
  } catch (error) { return fail(error); }
}

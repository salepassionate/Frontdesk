import { fail, ok, requireBusinessId, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Messages the AI receptionist took for the signed-in owner's business.
export async function GET() {
  try {
    const businessId = await requireBusinessId(await requireUser());
    const rows = await query<Record<string, unknown>>(
      `select id, caller_name, callback_number, body, status, created_at
       from messages where business_id = $1 order by created_at desc limit 200`,
      [businessId],
    );
    return ok({ messages: rows.map(row => ({ ...row, created_at: new Date(row.created_at as string).toISOString() })) });
  } catch (error) { return fail(error); }
}

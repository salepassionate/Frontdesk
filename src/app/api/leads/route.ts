import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// Leads (APP_SPEC C9): messages and callback requests the AI captured.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const leads = await query(
      `select id, conversation_id, name, email, phone, interest, notes, status, created_at
       from leads where business_id = $1 order by created_at desc`,
      [business.id],
    );
    return ok({ leads });
  } catch (error) { return fail(error); }
}

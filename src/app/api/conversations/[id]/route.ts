import { HttpError, fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

// Call Details modal: the transcript of one call.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const [conversation] = await query('select id from conversations where id = $1 and business_id = $2', [id, business.id]);
    if (!conversation) throw new HttpError(404, 'Call not found.');
    const messages = await query(
      `select id, role, content, created_at from conversation_messages
       where conversation_id = $1 and role in ('user', 'assistant') order by id`,
      [id],
    );
    return ok({ messages });
  } catch (error) { return fail(error); }
}

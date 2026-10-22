import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

/** One import's progress and, once ready, its product drafts. */
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Import not found.');
    const [run] = await query(
      `select id, channel, status, message, posts_read, created_items, draft from channel_imports where id = $1 and business_id = $2`,
      [id, business.id],
    );
    if (!run) throw new HttpError(404, 'Import not found.');
    return ok(run);
  } catch (error) { return fail(error); }
}

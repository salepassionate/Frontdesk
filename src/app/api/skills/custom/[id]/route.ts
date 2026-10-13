import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseTopic } from '@/lib/skills';

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const topic = parseTopic(await readJson(request));
    const rows = await query(
      `update business_skills set title = $3, content = $4, enabled = $5, updated_at = now()
       where id = $1 and business_id = $2 and skill_key is null returning id`,
      [id, business.id, topic.title, topic.content, topic.enabled],
    );
    if (!rows.length) throw new HttpError(404, 'Topic not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from business_skills where id = $1 and business_id = $2 and skill_key is null returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Topic not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

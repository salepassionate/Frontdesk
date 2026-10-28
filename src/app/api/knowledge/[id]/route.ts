import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

const VALID_CATEGORIES = ['general', 'policies', 'staff', 'pricing', 'faq', 'instructions'] as const;

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);

    const title = String(body.title ?? '').trim();
    if (!title || title.length < 2 || title.length > 160) {
      throw new HttpError(400, 'Title must be between 2 and 160 characters.');
    }

    const category = String(body.category ?? 'general').trim();
    if (!VALID_CATEGORIES.includes(category as typeof VALID_CATEGORIES[number])) {
      throw new HttpError(400, 'Invalid category selected.');
    }

    const content = String(body.content ?? '').trim();
    if (!content || content.length < 10 || content.length > 10000) {
      throw new HttpError(400, 'Content must be between 10 and 10,000 characters.');
    }

    const isActive = body.is_active !== false;

    const rows = await query(
      `update business_knowledge
       set title = $3, category = $4, content = $5, is_active = $6, updated_at = now()
       where id = $1 and business_id = $2
       returning id`,
      [id, business.id, title, category, content, isActive],
    );

    if (!rows.length) {
      throw new HttpError(404, 'Knowledge document not found.');
    }

    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query(
      'delete from business_knowledge where id = $1 and business_id = $2 returning id',
      [id, business.id],
    );

    if (!rows.length) {
      throw new HttpError(404, 'Knowledge document not found.');
    }

    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}

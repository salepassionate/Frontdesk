import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

const VALID_CATEGORIES = ['general', 'policies', 'staff', 'pricing', 'faq', 'instructions'] as const;

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const items = await query<{
      id: string;
      title: string;
      category: string;
      content: string;
      is_active: boolean;
      sort_order: number;
      created_at: string;
      updated_at: string;
    }>(
      `select id, title, category, content, is_active, sort_order, created_at, updated_at
       from business_knowledge
       where business_id = $1
       order by sort_order, created_at desc`,
      [business.id],
    );
    return ok({ items });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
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

    const [row] = await query<{ id: string }>(
      `insert into business_knowledge (business_id, title, category, content, is_active, sort_order)
       values ($1, $2, $3, $4, $5, (select coalesce(max(sort_order), 0) + 1 from business_knowledge where business_id = $1))
       returning id, title, category, content, is_active, sort_order, created_at`,
      [business.id, title, category, content, isActive],
    );

    return ok({ item: row }, 201);
  } catch (error) {
    return fail(error);
  }
}

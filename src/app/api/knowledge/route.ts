import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { createKnowledgeItem } from '@/lib/knowledge';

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
    const item = await createKnowledgeItem(business.id, await readJson(request));
    return ok({ item }, 201);
  } catch (error) {
    return fail(error);
  }
}

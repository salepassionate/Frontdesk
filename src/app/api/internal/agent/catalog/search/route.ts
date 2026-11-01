import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's search_catalog tool. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const q = String(body.query ?? '').trim();
    const limit = Math.min(Number(body.limit) || 6, 50);

    const items = await query(
      `select id, title, price::float as price, category, status, description
       from catalog_items
       where business_id = $1 and ($2 = '' or title ilike $3 or category ilike $3)
       order by created_at desc
       limit $4`,
      [businessId, q, `%${q}%`, limit],
    );
    return ok({ items });
  } catch (error) { return fail(error); }
}

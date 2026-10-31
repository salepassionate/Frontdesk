import { HttpError, fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { ITEM_STATUSES, resolveCatalogItem } from '@/lib/catalog';
import { query } from '@/lib/db';

// Called by Owner Jarvis when the owner approves "mark this product active/inactive/sold". Same
// name-resolution as /api/internal/agent/catalog/variants. Authenticated with the shared
// INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const itemName = String(body.item_name ?? '').trim();
    if (!itemName) throw new HttpError(400, 'item_name is required.');
    const status = String(body.status ?? '').trim().toLowerCase();
    if (!(ITEM_STATUSES as readonly string[]).includes(status)) {
      throw new HttpError(400, `Status must be one of: ${ITEM_STATUSES.join(', ')}.`);
    }

    const items = await resolveCatalogItem(businessId, itemName);
    if (items.length === 0) throw new HttpError(404, `No product matching "${itemName}".`);
    if (items.length > 1) {
      throw new HttpError(409, `Multiple products match "${itemName}": ${items.map(i => i.title).join(', ')}. Be more specific.`);
    }

    const [item] = await query<{ id: string; title: string }>(
      'update catalog_items set status = $1, updated_at = now() where id = $2 and business_id = $3 returning id, title',
      [status, items[0].id, businessId],
    );
    return ok({ item });
  } catch (error) { return fail(error); }
}

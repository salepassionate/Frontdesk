import { HttpError, fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { resolveCatalogItem, updateCatalogVariant } from '@/lib/catalog';
import { query } from '@/lib/db';

// Called by Owner Jarvis when the owner approves a "update this product's price/stock" action
// card. Resolves the product by name (what the owner actually says) rather than requiring a
// catalog item/variant id, the same way /api/internal/agent/orders/review resolves an
// order_number. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const itemName = String(body.item_name ?? '').trim();
    if (!itemName) throw new HttpError(400, 'item_name is required.');

    const items = await resolveCatalogItem(businessId, itemName);
    if (items.length === 0) throw new HttpError(404, `No product matching "${itemName}".`);
    if (items.length > 1) {
      throw new HttpError(409, `Multiple products match "${itemName}": ${items.map(i => i.title).join(', ')}. Be more specific.`);
    }
    const item = items[0];

    const variants = await query<{ id: string; label: string }>(
      'select id, label from catalog_variants where item_id = $1 order by sort_order', [item.id],
    );
    if (variants.length === 0) throw new HttpError(404, `"${item.title}" has no sizes to update.`);

    let variant = variants[0];
    if (variants.length > 1) {
      const label = String(body.variant_label ?? '').trim().toLowerCase();
      const match = label ? variants.find(v => v.label.toLowerCase() === label) : undefined;
      if (!match) {
        throw new HttpError(409, `"${item.title}" has multiple sizes: ${variants.map(v => v.label).join(', ')}. Say which one.`);
      }
      variant = match;
    }

    const patch: Record<string, unknown> = {};
    if (body.price !== undefined) patch.price = body.price;
    if (body.stock !== undefined) patch.stock = body.stock;
    if (Object.keys(patch).length === 0) throw new HttpError(400, 'Nothing to update.');

    const updated = await updateCatalogVariant(businessId, variant.id, patch, { note: 'Jarvis' });
    return ok({ item_title: item.title, variant: updated });
  } catch (error) { return fail(error); }
}

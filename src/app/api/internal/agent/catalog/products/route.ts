import { HttpError, fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { createCatalogItem, createCatalogVariant } from '@/lib/catalog';

// Called by Owner Jarvis when the owner approves a "add this new perfume" action card. Creates
// the catalog item and its first size/price/stock together, since an item with no size isn't
// sellable yet. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const name = String(body.name ?? '').trim();
    if (!name) throw new HttpError(400, 'name is required.');
    if (body.price === undefined) throw new HttpError(400, 'price is required.');

    const item = await createCatalogItem(businessId, {
      item_type: 'product',
      title: name,
      description: body.description ?? '',
      category: body.category ?? '',
      // catalog_items.price is its own display/"from" price, read directly by search_catalog_items
      // and query_top_products in AIReceptionist - keep it in sync with the size being created so a
      // freshly-added product isn't reported as free.
      price: body.price,
    });
    const variant = await createCatalogVariant(
      businessId,
      item.id,
      { label: body.variant_label || 'Standard', price: body.price, stock: body.stock ?? 0 },
      { note: 'Jarvis' },
    );
    return ok({ item, variant }, 201);
  } catch (error) { return fail(error); }
}

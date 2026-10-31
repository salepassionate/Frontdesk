import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { updateCatalogVariant } from '@/lib/catalog';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string; variantId: string }> };

/** Edit a size (any of label, sku, price, stock, is_active, unit, min/max_quantity, is_sample). Stock changes are logged. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id, variantId } = await params;
    const business = await requireBusiness(await requireUser());
    const updated = await updateCatalogVariant(business.id, variantId, await readJson(request), { itemId: id });
    return ok({ variant: updated });
  } catch (error) { return fail(error); }
}

/** Past orders keep their line (name, size, price); only the link to the size is cleared. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id, variantId } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query(
      'delete from catalog_variants where id = $1 and item_id = $2 and business_id = $3 returning id', [variantId, id, business.id],
    );
    if (!rows.length) throw new HttpError(404, 'Size not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

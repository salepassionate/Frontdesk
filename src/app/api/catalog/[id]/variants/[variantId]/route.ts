import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { VARIANT_COLUMNS, parseVariant, type VariantInput } from '@/lib/catalog';
import { query, transaction } from '@/lib/db';

type Params = { params: Promise<{ id: string; variantId: string }> };

/** Edit a size (any of label, sku, price, stock, is_active, unit, min/max_quantity, is_sample). Stock changes are logged. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id, variantId } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const updated = await transaction(async client => {
      const current = (await client.query<VariantInput>(
        `select label, sku, price::float as price, stock, is_active, unit, min_quantity, max_quantity, is_sample from catalog_variants
         where id = $1 and item_id = $2 and business_id = $3 for update`,
        [variantId, id, business.id],
      )).rows[0];
      if (!current) throw new HttpError(404, 'Size not found.');
      const variant = parseVariant(body, current);
      const row = (await client.query(
        `update catalog_variants set label = $2, sku = $3, price = $4, stock = $5, is_active = $6,
           unit = $7, min_quantity = $8, max_quantity = $9, is_sample = $10, updated_at = now()
         where id = $1 returning ${VARIANT_COLUMNS}`,
        [variantId, variant.label, variant.sku, variant.price, variant.stock, variant.is_active,
          variant.unit, variant.min_quantity, variant.max_quantity, variant.is_sample],
      )).rows[0];
      // A lower size price can leave wholesale prices that are no longer lower: those tiers go.
      await client.query('delete from catalog_variant_tiers where variant_id = $1 and price >= $2', [variantId, variant.price]);
      const change = variant.stock - current.stock;
      if (change !== 0) {
        await client.query(
          `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, $4, 'Dashboard')`,
          [business.id, variantId, change, change > 0 ? 'restock' : 'adjustment'],
        );
      }
      return row;
    });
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

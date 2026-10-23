import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { VARIANT_COLUMNS, assertOwnItem, parseVariant } from '@/lib/catalog';
import { query, transaction } from '@/lib/db';
import { businessModules } from '@/lib/modules';

type Params = { params: Promise<{ id: string }> };

// Item detail › Sizes & stock: the sizes the AI can sell, each with price and stock.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await assertOwnItem(business.id, id);
    const [variants, modules] = await Promise.all([
      query(
        `select ${VARIANT_COLUMNS} from catalog_variants where item_id = $1 and business_id = $2 order by sort_order, created_at`,
        [id, business.id],
      ),
      // Which size fields to show: units, samples, wholesale prices (db/modules.sql).
      businessModules(business.id),
    ]);
    return ok({ variants, modules });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    await assertOwnItem(business.id, id);
    const variant = parseVariant(await readJson(request));
    const created = await transaction(async client => {
      const row = (await client.query(
        `insert into catalog_variants (business_id, item_id, label, sku, price, stock, is_active, unit, min_quantity, max_quantity, is_sample, sort_order)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
           (select coalesce(max(sort_order) + 1, 0) from catalog_variants where item_id = $2))
         returning ${VARIANT_COLUMNS}`,
        [business.id, id, variant.label, variant.sku, variant.price, variant.stock, variant.is_active,
          variant.unit, variant.min_quantity, variant.max_quantity, variant.is_sample],
      )).rows[0];
      if (variant.stock > 0) {
        await client.query(
          `insert into inventory_movements (business_id, variant_id, change, reason, note) values ($1, $2, $3, 'restock', 'Dashboard')`,
          [business.id, row.id, variant.stock],
        );
      }
      return row;
    });
    return ok({ variant: created }, 201);
  } catch (error) { return fail(error); }
}

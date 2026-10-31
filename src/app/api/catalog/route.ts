import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { ITEM_COLUMNS, createCatalogItem } from '@/lib/catalog';
import { query } from '@/lib/db';

// Dashboard catalog (APP_SPEC C3–C4). Filtering happens in the browser.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    // Items sold in sizes also show their cheapest active size and total stock.
    const items = await query(
      `select ${ITEM_COLUMNS},
              (select count(*)::int from catalog_variants v where v.item_id = catalog_items.id) as variant_count,
              (select min(v.price)::float from catalog_variants v where v.item_id = catalog_items.id and v.is_active) as from_price,
              (select coalesce(sum(v.stock), 0)::int from catalog_variants v where v.item_id = catalog_items.id and v.is_active) as total_stock
       from catalog_items where business_id = $1 order by created_at desc`,
      [business.id],
    );
    return ok({ items, slug: business.slug });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const created = await createCatalogItem(business.id, await readJson(request));
    return ok({ id: created.id }, 201);
  } catch (error) { return fail(error); }
}

import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { VARIANT_COLUMNS, assertOwnItem, createCatalogVariant } from '@/lib/catalog';
import { query } from '@/lib/db';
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
    const created = await createCatalogVariant(business.id, id, await readJson(request));
    return ok({ variant: created }, 201);
  } catch (error) { return fail(error); }
}

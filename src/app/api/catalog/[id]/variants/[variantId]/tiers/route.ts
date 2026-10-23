import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { parseTiers } from '@/lib/catalog';
import { query, transaction } from '@/lib/db';

type Params = { params: Promise<{ id: string; variantId: string }> };

const TIER_COLUMNS = 'id, min_quantity, price::float as price';

// Item detail › Sizes & stock › Wholesale prices (db/modules.sql): a lower price per
// unit from a quantity. sales_variant_price() uses them while the wholesale module is on.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id, variantId } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const tiers = await query(
      `select ${TIER_COLUMNS} from catalog_variant_tiers t
       where t.variant_id = $1 and t.business_id = $2
         and exists (select 1 from catalog_variants v where v.id = t.variant_id and v.item_id = $3)
       order by min_quantity`,
      [variantId, business.id, id],
    );
    return ok({ tiers });
  } catch (error) { return fail(error); }
}

/** Replaces the size's wholesale prices: { tiers: [{ min_quantity, price }] } (empty list removes them). */
export async function PUT(request: Request, { params }: Params) {
  try {
    const { id, variantId } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const tiers = await transaction(async client => {
      const variant = (await client.query<{ price: number }>(
        'select price::float as price from catalog_variants where id = $1 and item_id = $2 and business_id = $3 for update',
        [variantId, id, business.id],
      )).rows[0];
      if (!variant) throw new HttpError(404, 'Size not found.');
      const parsed = parseTiers(body.tiers, variant.price);
      await client.query('delete from catalog_variant_tiers where variant_id = $1 and business_id = $2', [variantId, business.id]);
      if (parsed.length) {
        await client.query(
          `insert into catalog_variant_tiers (business_id, variant_id, min_quantity, price)
           select $1, $2, t.min_quantity, t.price from unnest($3::int[], $4::numeric[]) as t(min_quantity, price)`,
          [business.id, variantId, parsed.map(tier => tier.min_quantity), parsed.map(tier => tier.price)],
        );
      }
      return (await client.query(
        `select ${TIER_COLUMNS} from catalog_variant_tiers where variant_id = $1 order by min_quantity`, [variantId],
      )).rows;
    });
    return ok({ tiers });
  } catch (error) { return fail(error); }
}

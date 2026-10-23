import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { assertOwnItem } from '@/lib/catalog';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

// Item detail › Promotions: running promotions that cover this item, with the price
// each size sells at (sales_variant_price picks the best promotion for the quantity).
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await assertOwnItem(business.id, id);
    const promotions = await query(
      `select p.id, p.name, p.percent::float as percent, p.min_quantity, p.ends_at,
              coalesce((select json_agg(json_build_object('id', v.id, 'label', v.label, 'price', sp.price::float,
                                                          'list_price', sp.list_price::float, 'promo_name', sp.promo_name)
                                        order by v.sort_order, v.label)
                        from catalog_variants v cross join lateral sales_variant_price(v.id, p.min_quantity) sp
                        where v.item_id = $1 and v.is_active), '[]') as prices
       from promotions p
       where p.business_id = $2 and p.is_active and p.starts_at <= now() and (p.ends_at is null or p.ends_at > now())
         and (cardinality(p.item_ids) = 0 or $1::uuid = any(p.item_ids))
       order by p.percent desc`,
      [id, business.id],
    );
    return ok({ promotions });
  } catch (error) { return fail(error); }
}

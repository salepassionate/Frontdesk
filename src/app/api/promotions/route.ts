import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';
import { PROMOTION_COLUMNS, parsePromotion } from '@/lib/promotions';

// Promotions page (db/sales_rules.sql). Salespeople may read them to answer buyers.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const promotions = await query(
      `select ${PROMOTION_COLUMNS},
              coalesce((select json_agg(json_build_object('id', i.id, 'title', i.title) order by i.title)
                        from catalog_items i where i.business_id = p.business_id and i.id = any(p.item_ids)), '[]') as items
       from promotions p where business_id = $1 order by created_at desc`,
      [business.id],
    );
    return ok({ promotions });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const promo = await parsePromotion(business.id, await readJson(request));
    const [created] = await query(
      `insert into promotions (business_id, name, percent, item_ids, min_quantity, starts_at, ends_at)
       values ($1, $2, $3, $4, $5, $6, $7) returning ${PROMOTION_COLUMNS}`,
      [business.id, promo.name, promo.percent, promo.item_ids, promo.min_quantity, promo.starts_at, promo.ends_at],
    );
    return ok({ promotion: created }, 201);
  } catch (error) { return fail(error); }
}

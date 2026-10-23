import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { PROMOTION_COLUMNS, parsePromotion, type PromotionInput } from '@/lib/promotions';

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f-]{36}$/i;

/** Edit a promotion, or Pause / Resume it: { is_active: boolean }. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!UUID.test(id)) throw new HttpError(404, 'Promotion not found.');
    const body = await readJson(request);
    const [current] = await query<PromotionInput & { is_active: boolean }>(
      `select name, percent::float as percent, item_ids, min_quantity, starts_at, ends_at, is_active
       from promotions where id = $1 and business_id = $2`,
      [id, business.id],
    );
    if (!current) throw new HttpError(404, 'Promotion not found.');
    if (body.is_active !== undefined && typeof body.is_active !== 'boolean') throw new HttpError(400, 'Choose pause or resume.');
    const isActive = body.is_active ?? current.is_active;
    const fields = { ...body };
    delete fields.is_active;
    const promo = await parsePromotion(business.id, fields, current);
    const [updated] = await query(
      `update promotions set name = $3, percent = $4, item_ids = $5, min_quantity = $6, starts_at = $7, ends_at = $8, is_active = $9
       where id = $1 and business_id = $2 returning ${PROMOTION_COLUMNS}`,
      [id, business.id, promo.name, promo.percent, promo.item_ids, promo.min_quantity, promo.starts_at, promo.ends_at, isActive],
    );
    return ok({ promotion: updated });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!UUID.test(id)) throw new HttpError(404, 'Promotion not found.');
    const rows = await query('delete from promotions where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Promotion not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

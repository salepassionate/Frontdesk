import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { ITEM_COLUMNS, ITEM_FIELDS, ITEM_STATUSES, assertOwnAgent, itemValues, parseItem } from '@/lib/catalog';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

// One catalog item: detail page, Edit modal, quick toggles, delete (APP_SPEC C5).
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const [item] = await query(`select ${ITEM_COLUMNS} from catalog_items where id = $1 and business_id = $2`, [id, business.id]);
    if (!item) throw new HttpError(404, 'Item not found.');
    return ok({ item });
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const item = parseItem(await readJson(request));
    await assertOwnAgent(business.id, item.agent_id);
    const assignments = ITEM_FIELDS.split(',').map((field, index) => `${field.trim()} = $${index + 3}`).join(', ');
    const rows = await query(
      `update catalog_items set ${assignments}, updated_at = now() where id = $1 and business_id = $2 returning id`,
      [id, business.id, ...itemValues(item)],
    );
    if (!rows.length) throw new HttpError(404, 'Item not found.');
    return ok({ id });
  } catch (error) { return fail(error); }
}

/** Quick toggles: { storefront_enabled } | { visible_to_ai } | { is_featured } | { status }. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const [field] = Object.keys(body);
    const flags = ['storefront_enabled', 'visible_to_ai', 'is_featured'];
    if (flags.includes(field) ? typeof body[field] !== 'boolean'
      : field !== 'status' || !(ITEM_STATUSES as readonly string[]).includes(body.status)) {
      throw new HttpError(400, 'Unknown change.');
    }
    const rows = await query(
      `update catalog_items set ${field} = $1, updated_at = now() where id = $2 and business_id = $3 returning id`,
      [body[field], id, business.id],
    );
    if (!rows.length) throw new HttpError(404, 'Item not found.');
    return ok({ id });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from catalog_items where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Item not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

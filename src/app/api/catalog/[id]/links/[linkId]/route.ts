import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string; linkId: string }> };

/** Removes one of the owner's suggestions; both items stay in the catalog. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id, linkId } = await params;
    const business = await requireBusiness(await requireUser());
    if (![id, linkId].every(value => /^[0-9a-f-]{36}$/i.test(value))) throw new HttpError(404, 'Suggestion not found.');
    const rows = await query(
      'delete from catalog_item_links where id = $1 and item_id = $2 and business_id = $3 returning id', [linkId, id, business.id],
    );
    if (!rows.length) throw new HttpError(404, 'Suggestion not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

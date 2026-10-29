import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { assertOwnItem } from '@/lib/catalog';
import { suggestLinks } from '@/lib/catalog-suggestions';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

// Item detail › Alternatives & pairings: candidates computed from the business's own catalog
// (brand/notes/price), for the owner to approve into a real catalog_item_links row — or ignore.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await assertOwnItem(business.id, id);
    const existing = await query<{ related_id: string }>(
      'select related_id from catalog_item_links where item_id = $1 and business_id = $2', [id, business.id],
    );
    const suggestions = await suggestLinks(business.id, id, new Set(existing.map(row => row.related_id)));
    return ok({ suggestions });
  } catch (error) { return fail(error); }
}

import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';

// Catalog item form › product profile (db/catalog_schema.sql): the standard
// fields of the business's industry plus its own. Values live in item.details.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const attributes = await query(
      `select id, key, label, label_am, kind, options, help, ai_use, sort_order from attribute_definitions
       where (business_id is null and industry_id = $1) or business_id = $2
       order by sort_order, label`,
      [business.industry_id, business.id],
    );
    return ok({ attributes });
  } catch (error) { return fail(error); }
}

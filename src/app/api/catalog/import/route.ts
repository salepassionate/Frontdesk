import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { ITEM_FIELDS, itemValues, parseItem } from '@/lib/catalog';
import { transaction } from '@/lib/db';

// Import Excel (APP_SPEC C3, Flow 21): the browser parses the sheet and sends
// rows; every row is validated again here and all are saved, or none.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    if (!Array.isArray(body.rows) || !body.rows.length) throw new HttpError(400, 'No rows to import.');
    if (body.rows.length > 500) throw new HttpError(400, 'Import at most 500 items at a time.');
    const items = body.rows.map((row: Record<string, unknown>, index: number) => {
      try { return parseItem({ ...row, images: [], details: [], agent_id: null }); }
      catch (error) { throw new HttpError(400, `Row ${index + 2}: ${error instanceof Error ? error.message : 'invalid'}`); }
    });
    const placeholders = itemValues(items[0]).map((_, index) => `$${index + 2}`).join(', ');
    await transaction(async client => {
      for (const item of items) {
        await client.query(`insert into catalog_items (business_id, ${ITEM_FIELDS}) values ($1, ${placeholders})`, [business.id, ...itemValues(item)]);
      }
    });
    return ok({ imported: items.length }, 201);
  } catch (error) { return fail(error); }
}

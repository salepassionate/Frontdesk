import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import {
  UUID, assertLabelFree, listAttributes, parseAiUse, parseLabel, parseOpenValues, parseOptions, parseTemplate, upsertOverride,
  type AttributeRow,
} from '@/lib/attributes';

type Params = { params: Promise<{ id: string }> };

/** The field the id names: a standard field of the industry or a row of the business. */
async function findField(id: string, business: { id: string; industry_id: string }) {
  if (!UUID.test(id)) throw new HttpError(404, 'Field not found.');
  const [row] = await query<AttributeRow>(
    `select * from attribute_definitions where id = $1 and (business_id = $2 or (business_id is null and industry_id = $3))`,
    [id, business.id, business.industry_id],
  );
  if (!row) throw new HttpError(404, 'Field not found.');
  return row;
}

/**
 * Edit a field, or move it: { move: 'up' | 'down' }. An own field can change everything but its key and type.
 * A standard field only takes { enabled, ai_use, headline, label_am, sort_order }: that is saved as the
 * business's override row, so the standard definition itself never changes.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const current = await findField(id, business);
    const fields = await listAttributes(business, true);
    const [standard] = await query<AttributeRow>(
      'select * from attribute_definitions where business_id is null and industry_id = $1 and key = $2', [business.industry_id, current.key],
    );

    if (body.move !== undefined) {
      if (body.move !== 'up' && body.move !== 'down') throw new HttpError(400, 'Choose up or down.');
      const at = fields.findIndex(field => field.key === current.key);
      const other = at + (body.move === 'up' ? -1 : 1);
      if (at !== -1 && other >= 0 && other < fields.length) {
        const order = [...fields];
        [order[at], order[other]] = [order[other], order[at]];
        await transaction(async client => {
          for (const [index, field] of order.entries()) {
            const sort = (index + 1) * 10;
            if (field.sort_order === sort) continue;
            if (field.business_id) await client.query('update attribute_definitions set sort_order = $2 where id = $1', [field.id, sort]);
            else await upsertOverride(client, business.id, field, { sort_order: sort });
          }
        });
      }
      return ok({ attributes: await listAttributes(business, true) });
    }

    if (body.headline !== undefined && typeof body.headline !== 'boolean') throw new HttpError(400, 'Choose whether to show it next to the product name.');
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') throw new HttpError(400, 'Choose on or off.');
    const headline: boolean = body.headline ?? current.headline;
    const enabled: boolean = body.enabled ?? current.enabled;
    const aiUse = body.ai_use === undefined ? current.ai_use : parseAiUse(body.ai_use);
    const labelAm = body.label_am === undefined ? current.label_am : String(body.label_am).trim();
    if (labelAm.length > 60) throw new HttpError(400, 'Keep the Amharic name to 60 characters or fewer.');
    const sortOrder = body.sort_order === undefined ? current.sort_order : Number(body.sort_order);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100_000) throw new HttpError(400, 'Choose a valid position.');

    if (standard) {
      // A standard field (or its override): only these columns can differ from the standard definition.
      const row = await transaction(client => upsertOverride(client, business.id, standard, {
        enabled, ai_use: aiUse, headline, label_am: labelAm, sort_order: sortOrder,
      }));
      return ok({ attribute: { ...row, source: 'override' } });
    }

    const label = body.label === undefined ? current.label : parseLabel(body.label);
    assertLabelFree(fields, label, current.key);
    const options = body.options === undefined ? current.options : parseOptions(current.kind, body.options);
    const help = body.help === undefined ? current.help : String(body.help).trim();
    if (help.length > 200) throw new HttpError(400, 'Keep the help text to 200 characters or fewer.');
    const aiTemplate = parseTemplate(headline, body.ai_template === undefined ? current.ai_template : body.ai_template, body.ai_template !== undefined);
    const openValues = parseOpenValues(body.open_values === undefined ? current.open_values : body.open_values, options);
    const [updated] = await query<AttributeRow>(
      `update attribute_definitions set label = $3, label_am = $4, options = $5, help = $6, ai_use = $7, headline = $8, ai_template = $9,
         open_values = $10, enabled = $11, sort_order = $12 where id = $1 and business_id = $2 returning *`,
      [id, business.id, label, labelAm, JSON.stringify(options), help, aiUse, headline, aiTemplate, openValues, enabled, sortOrder],
    );
    return ok({ attribute: { ...updated, source: 'own' } });
  } catch (error) { return fail(error); }
}

/** Remove an own field (products keep their values) or reset an overridden standard field to its standard definition. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const current = await findField(id, business);
    if (current.business_id === null) throw new HttpError(400, "Standard fields can't be removed. Switch them off instead.");
    await query('delete from attribute_definitions where id = $1 and business_id = $2', [id, business.id]);
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';
import {
  ATTRIBUTE_KINDS, MAX_OWN_FIELDS, assertLabelFree, listAttributes, parseAiUse, parseLabel, parseOpenValues, parseOptions, parseTemplate,
  slugKey, type AttributeRow,
} from '@/lib/attributes';

// Product fields (db/configurable.sql): the business's industry fields, overridden or extended by its own.
// The product form reads them (GET); owners and managers add and change them in Settings › Product fields.
export async function GET(request: Request) {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const all = new URL(request.url).searchParams.get('all') === '1';
    return ok({ attributes: await listAttributes(business, all) });
  } catch (error) { return fail(error); }
}

/** Add one of the business's own fields. */
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const label = parseLabel(body.label);
    const kind = String(body.kind ?? '');
    if (!(ATTRIBUTE_KINDS as readonly string[]).includes(kind)) throw new HttpError(400, 'Choose the type of field.');
    const options = parseOptions(kind, body.options);
    const aiUse = parseAiUse(body.ai_use);
    const headline = body.headline === true;
    const aiTemplate = parseTemplate(headline, body.ai_template, true);
    const openValues = parseOpenValues(body.open_values, options);
    const labelAm = String(body.label_am ?? '').trim();
    const help = String(body.help ?? '').trim();
    if (labelAm.length > 60) throw new HttpError(400, 'Keep the Amharic name to 60 characters or fewer.');
    if (help.length > 200) throw new HttpError(400, 'Keep the help text to 200 characters or fewer.');

    const fields = await listAttributes(business, true);
    if (fields.filter(field => field.source === 'own').length >= MAX_OWN_FIELDS) {
      throw new HttpError(400, `You can add up to ${MAX_OWN_FIELDS} fields of your own.`);
    }
    assertLabelFree(fields, label);
    // A key no standard field of the industry and none of the business's rows has (a disabled one still counts).
    const taken = new Set((await query<{ key: string }>(
      'select key from attribute_definitions where business_id = $1 or (business_id is null and industry_id = $2)', [business.id, business.industry_id],
    )).map(row => row.key));
    const base = slugKey(label);
    let key = base;
    for (let n = 2; taken.has(key); n++) key = `${base}_${n}`;
    const sortOrder = Math.max(0, ...fields.map(field => field.sort_order)) + 10;

    const [created] = await query<AttributeRow>(
      `insert into attribute_definitions (business_id, key, label, label_am, kind, options, help, ai_use, sort_order, headline, ai_template, open_values)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning *`,
      [business.id, key, label, labelAm, kind, JSON.stringify(options), help, aiUse, sortOrder, headline, aiTemplate, openValues],
    );
    return ok({ attribute: { ...created, source: 'own' } }, 201);
  } catch (error) { return fail(error); }
}

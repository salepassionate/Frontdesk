import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { SERVICE_TEMPLATES } from '@/constants/presets';
import type { IndustryId } from '@/constants';

// Adds the chosen industry service templates (Service Catalog "Add n Selected").
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { keys } = await readJson(request);
    if (!Array.isArray(keys) || !keys.length) throw new HttpError(400, 'Select at least one service.');
    const templates = (SERVICE_TEMPLATES[business.industry_id as IndustryId] ?? []).filter(template => keys.includes(template.key));
    if (!templates.length) throw new HttpError(400, 'Those services are not available for your industry.');
    const added = await transaction(async client => {
      const existing = await client.query<{ template_key: string }>(
        `select template_key from services where business_id = $1 and template_key <> ''`, [business.id],
      );
      const have = new Set(existing.rows.map(row => row.template_key));
      let count = 0;
      for (const template of templates) {
        if (have.has(template.key)) continue;
        await client.query(
          `insert into services (business_id, name, description, category, duration_minutes, price_type, price, template_key, sort_order)
           values ($1, $2, $3, $4, $5, $6, $7, $8, (select coalesce(max(sort_order), 0) + 1 from services where business_id = $1))`,
          [business.id, template.name, template.description, template.specialty, template.duration, template.priceType, template.price, template.key],
        );
        count++;
      }
      return count;
    });
    return ok({ added });
  } catch (error) { return fail(error); }
}

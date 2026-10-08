import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { FAQ_TEMPLATES } from '@/constants/presets';
import type { IndustryId } from '@/constants';

// Adds the chosen industry FAQ templates ("+ Add" / "Add n Selected").
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { keys } = await readJson(request);
    if (!Array.isArray(keys) || !keys.length) throw new HttpError(400, 'Select at least one question.');
    const templates = (FAQ_TEMPLATES[business.industry_id as IndustryId] ?? []).filter(template => keys.includes(template.key));
    if (!templates.length) throw new HttpError(400, 'Those questions are not available for your industry.');
    const added = await transaction(async client => {
      const existing = await client.query<{ template_key: string }>(
        `select template_key from faqs where business_id = $1 and template_key <> ''`, [business.id],
      );
      const have = new Set(existing.rows.map(row => row.template_key));
      let count = 0;
      for (const template of templates) {
        if (have.has(template.key)) continue;
        await client.query(
          'insert into faqs (business_id, question, answer, category, template_key) values ($1, $2, $3, $4, $5)',
          [business.id, template.question, template.answer, template.topic, template.key],
        );
        count++;
      }
      return count;
    });
    return ok({ added });
  } catch (error) { return fail(error); }
}

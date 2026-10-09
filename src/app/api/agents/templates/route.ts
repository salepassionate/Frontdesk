import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { assertAgentCapacity } from '@/lib/agents';
import { transaction } from '@/lib/db';
import { agentTemplatesFor } from '@/constants/presets';
import type { IndustryId } from '@/constants';

// "+ Activate Agent" on an AI Agent Template card.
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { key } = await readJson(request);
    const template = agentTemplatesFor(business.industry_id as IndustryId).find(entry => entry.key === key);
    if (!template) throw new HttpError(404, 'That agent template is not available for your industry.');
    const agent = await transaction(async client => {
      const existing = await client.query('select 1 from agents where business_id = $1 and template_key = $2', [business.id, template.key]);
      if (existing.rows.length) throw new HttpError(409, `${template.name} is already active.`);
      await assertAgentCapacity(client, business.id, business.plan);
      const { rows } = await client.query<{ id: string; name: string }>(
        `insert into agents (business_id, name, voice, personality, interruption_sensitivity, greeting, system_prompt, template_key)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning id, name`,
        [business.id, template.name, template.voice, template.personality, template.interruption,
          template.greeting.replaceAll('{business}', business.name), template.systemPrompt.replaceAll('{business}', business.name), template.key],
      );
      return rows[0];
    });
    return ok({ agent }, 201);
  } catch (error) { return fail(error); }
}

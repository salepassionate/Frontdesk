import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { AGENT_COLUMNS, parseAgent, setAgentServices } from '@/lib/agents';
import { query, transaction } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const [agent] = await query(`select ${AGENT_COLUMNS} from agents where id = $1 and business_id = $2`, [id, business.id]);
    if (!agent) throw new HttpError(404, 'Agent not found.');
    return ok({ agent, business: { id: business.id } });
  } catch (error) { return fail(error); }
}

// Edit Agent: settings (step 1) and, when serviceIds is sent, assigned services (step 2).
export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const agent = parseAgent(body);
    await transaction(async client => {
      const { rows } = await client.query(
        `update agents set name = $3, voice = $4, personality = $5, interruption_sensitivity = $6, language = $7,
           greeting = $8, system_prompt = $9, agent_role = $10, sales_style = $11, sales_goal = $12
         where id = $1 and business_id = $2 returning id`,
        [id, business.id, agent.name, agent.voice, agent.personality, agent.interruption_sensitivity, agent.language, agent.greeting, agent.system_prompt,
          agent.agent_role, agent.sales_style, agent.sales_goal],
      );
      if (!rows.length) throw new HttpError(404, 'Agent not found.');
      await setAgentServices(client, business.id, id, body.serviceIds);
    });
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

// Active / inactive toggle.
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const { is_active } = await readJson(request);
    const rows = await query('update agents set is_active = $3 where id = $1 and business_id = $2 returning id', [id, business.id, Boolean(is_active)]);
    if (!rows.length) throw new HttpError(404, 'Agent not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from agents where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Agent not found.');
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

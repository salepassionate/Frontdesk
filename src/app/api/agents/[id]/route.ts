import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { AGENT_COLUMNS, parseAgent, parseLlm, setAgentServices } from '@/lib/agents';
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

// Active / inactive toggle, and the AI model settings (db/configurable.sql): only the fields sent change.
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const llm = parseLlm(body);
    const rows = await query(
      `update agents set is_active = coalesce($3, is_active), llm_model = coalesce($4, llm_model),
         llm_fallbacks = coalesce($5, llm_fallbacks), temperature = case when $6::boolean then $7 else temperature end
       where id = $1 and business_id = $2 returning id`,
      [id, business.id, body.is_active === undefined ? null : Boolean(body.is_active), llm.llm_model ?? null, llm.llm_fallbacks ?? null,
        llm.temperature !== undefined, llm.temperature ?? null],
    );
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

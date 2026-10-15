import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { AGENT_COLUMNS, assertAgentCapacity, parseAgent, setAgentServices } from '@/lib/agents';
import { query, transaction } from '@/lib/db';

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const agents = await query(`select ${AGENT_COLUMNS} from agents where business_id = $1 order by created_at`, [business.id]);
    return ok({ agents, plan: business.plan });
  } catch (error) { return fail(error); }
}

// Custom agent (the "+ New Agent" flow; same two-step form as Edit).
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const agent = parseAgent(body);
    const row = await transaction(async client => {
      await assertAgentCapacity(client, business.id, business.plan);
      const { rows } = await client.query<{ id: string }>(
        `insert into agents (business_id, name, voice, personality, interruption_sensitivity, language, greeting, system_prompt,
           agent_role, sales_style, sales_goal)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
        [business.id, agent.name, agent.voice, agent.personality, agent.interruption_sensitivity, agent.language, agent.greeting, agent.system_prompt,
          agent.agent_role, agent.sales_style, agent.sales_goal],
      );
      await setAgentServices(client, business.id, rows[0].id, body.serviceIds);
      return rows[0];
    });
    return ok({ id: row.id }, 201);
  } catch (error) { return fail(error); }
}

import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { assertOwnAgent } from '@/lib/catalog';
import { query } from '@/lib/db';
import { WIDGET_COLUMNS, parseWidget } from '@/lib/widgets';

// Widget page (APP_SPEC C17): the business's widgets plus its agents for the
// "Widget Templates" section.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [widgets, agents] = await Promise.all([
      query(`select ${WIDGET_COLUMNS} from widgets w left join agents a on a.id = w.agent_id where w.business_id = $1 order by w.created_at`, [business.id]),
      query(
        `select a.id, a.name, a.voice, a.personality, a.interruption_sensitivity, a.greeting, a.is_active,
                (select count(*)::int from agent_services s where s.agent_id = a.id) as service_count
         from agents a where a.business_id = $1 order by a.created_at`,
        [business.id],
      ),
    ]);
    return ok({ widgets, agents, businessId: business.id });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const widget = parseWidget(await readJson(request));
    await assertOwnAgent(business.id, widget.agent_id);
    const [row] = await query<{ id: string }>(
      `insert into widgets (business_id, agent_id, name, position, color, greeting, theme, is_active)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [business.id, widget.agent_id, widget.name, widget.position, widget.color, widget.greeting, widget.theme, widget.is_active],
    );
    return ok({ id: row.id }, 201);
  } catch (error) { return fail(error); }
}

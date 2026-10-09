import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { assertOwnAgent } from '@/lib/catalog';
import { query } from '@/lib/db';
import { parseWidget } from '@/lib/widgets';

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const widget = parseWidget(await readJson(request));
    await assertOwnAgent(business.id, widget.agent_id);
    const rows = await query(
      `update widgets set agent_id = $3, name = $4, position = $5, color = $6, greeting = $7, theme = $8, is_active = $9
       where id = $1 and business_id = $2 returning id`,
      [id, business.id, widget.agent_id, widget.name, widget.position, widget.color, widget.greeting, widget.theme, widget.is_active],
    );
    if (!rows.length) throw new HttpError(404, 'Widget not found.');
    return ok({ id });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const rows = await query('delete from widgets where id = $1 and business_id = $2 returning id', [id, business.id]);
    if (!rows.length) throw new HttpError(404, 'Widget not found.');
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

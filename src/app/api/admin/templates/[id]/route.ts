import { HttpError, fail, ok, readJson, requireAdmin } from '@/lib/api-server';
import { query } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!id || typeof id !== 'string') throw new HttpError(400, 'Invalid template id.');

    const [template] = await query<{
      id: string;
      name: string;
      emoji: string;
      description: string;
      category: string;
      chat_mode: string;
      modules: Record<string, unknown>;
      custom_terms: Record<string, string>;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    }>(
      `select id, name, emoji, description, category, chat_mode, modules, custom_terms, is_active, created_at, updated_at
       from industry_templates where id = $1`,
      [id],
    );

    if (!template) throw new HttpError(404, 'Industry template not found.');

    const services = await query(
      `select id, name, duration_minutes, price::float as price, description, is_popular, sort_order, images
       from template_services where template_id = $1 order by sort_order asc, name asc`,
      [id],
    );

    const faqs = await query(
      `select id, question, answer, topic, sort_order
       from template_faqs where template_id = $1 order by sort_order asc, question asc`,
      [id],
    );

    const agents = await query(
      `select id, name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal, sort_order
       from template_agents where template_id = $1 order by sort_order asc, name asc`,
      [id],
    );

    return ok({ template, services, faqs, agents });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!id || typeof id !== 'string') throw new HttpError(400, 'Invalid template id.');

    const body = await readJson(request);

    // Dynamic field update
    const updates: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (typeof body.is_active === 'boolean') {
      updates.push(`is_active = $${idx++}`);
      values.push(body.is_active);
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      updates.push(`name = $${idx++}`);
      values.push(body.name.trim());
    }
    if (typeof body.emoji === 'string' && body.emoji.trim()) {
      updates.push(`emoji = $${idx++}`);
      values.push(body.emoji.trim());
    }
    if (typeof body.description === 'string') {
      updates.push(`description = $${idx++}`);
      values.push(body.description.trim());
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      updates.push(`category = $${idx++}`);
      values.push(body.category.trim());
    }
    if (typeof body.chat_mode === 'string' && body.chat_mode.trim()) {
      updates.push(`chat_mode = $${idx++}`);
      values.push(body.chat_mode.trim());
    }
    if (body.custom_terms && typeof body.custom_terms === 'object') {
      updates.push(`custom_terms = $${idx++}`);
      values.push(JSON.stringify(body.custom_terms));
    }

    if (updates.length === 0) {
      throw new HttpError(400, 'No valid fields provided for update.');
    }

    updates.push(`updated_at = now()`);
    values.push(id);

    const [updated] = await query(
      `update industry_templates set ${updates.join(', ')} where id = $${idx} returning *`,
      values,
    );

    if (!updated) throw new HttpError(404, 'Template not found.');

    return ok({ template: updated });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!id || typeof id !== 'string') throw new HttpError(400, 'Invalid template id.');

    const [deleted] = await query(
      `delete from industry_templates where id = $1 returning id`,
      [id],
    );

    if (!deleted) throw new HttpError(404, 'Template not found.');

    return ok({ deleted: true, id });
  } catch (error) {
    return fail(error);
  }
}

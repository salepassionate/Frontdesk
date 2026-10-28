import { HttpError, fail, ok, readJson, requireAdmin } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import type { PoolClient } from 'pg';

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await readJson(request);

    const id = String(body.id ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    const name = String(body.name ?? '').trim();
    const emoji = String(body.emoji ?? '🏢').trim() || '🏢';
    const description = String(body.description ?? '').trim();
    const category = String(body.category ?? 'services').trim() || 'services';
    const chatMode = String(body.chat_mode ?? 'booking').trim() || 'booking';
    const customTerms = typeof body.custom_terms === 'object' && body.custom_terms !== null ? body.custom_terms : {
      customer: 'Customer',
      customers: 'Customers',
      appointment: 'Appointment',
      appointments: 'Appointments',
    };

    if (!id || id.length < 2) throw new HttpError(400, 'A valid template identifier is required (e.g. "pet_grooming").');
    if (!name || name.length < 2) throw new HttpError(400, 'Template display name is required.');

    const [existing] = await query('select id from industry_templates where id = $1', [id]);
    if (existing) throw new HttpError(400, `An industry template with id "${id}" already exists.`);

    await transaction(async (client: PoolClient) => {
      await client.query(
        `insert into industry_templates (id, name, emoji, description, category, chat_mode, custom_terms, is_active)
         values ($1, $2, $3, $4, $5, $6, $7, true)`,
        [id, name, emoji, description, category, chatMode, JSON.stringify(customTerms)],
      );

      // If initial services were provided
      if (Array.isArray(body.services) && body.services.length > 0) {
        for (let i = 0; i < body.services.length; i++) {
          const s = body.services[i];
          if (s && s.name) {
            await client.query(
              `insert into template_services (template_id, name, duration_minutes, price, description, is_popular, sort_order, images)
               values ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
                id,
                String(s.name).trim(),
                Number(s.duration_minutes || 30),
                Number(s.price || 0),
                s.description ? String(s.description).trim() : null,
                Boolean(s.is_popular),
                i,
                Array.isArray(s.images) ? s.images : [],
              ],
            );
          }
        }
      }

      // If initial FAQs were provided
      if (Array.isArray(body.faqs) && body.faqs.length > 0) {
        for (let i = 0; i < body.faqs.length; i++) {
          const f = body.faqs[i];
          if (f && f.question && f.answer) {
            await client.query(
              `insert into template_faqs (template_id, question, answer, topic, sort_order)
               values ($1, $2, $3, $4, $5)`,
              [id, String(f.question).trim(), String(f.answer).trim(), String(f.topic || 'General').trim(), i],
            );
          }
        }
      }

      // If initial agent was provided
      if (body.agent && body.agent.name) {
        const ag = body.agent;
        await client.query(
          `insert into template_agents (template_id, name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            id,
            String(ag.name).trim(),
            String(ag.voice || 'alloy').trim(),
            String(ag.personality || 'friendly and professional').trim(),
            String(ag.greeting || `Hi, welcome to our office! How can I help you today?`).trim(),
            String(ag.system_prompt || `You are an AI assistant for a local ${name} business.`).trim(),
            ['sales', 'receptionist', 'support'].includes(ag.agent_role) ? ag.agent_role : 'receptionist',
            ['consultative', 'assertive'].includes(ag.sales_style) ? ag.sales_style : 'consultative',
            ['visit', 'callback', 'deposit', 'order'].includes(ag.sales_goal) ? ag.sales_goal : 'visit',
          ],
        );
      }
    });

    const [created] = await query('select * from industry_templates where id = $1', [id]);
    return ok({ template: created }, 201);
  } catch (error) {
    return fail(error);
  }
}

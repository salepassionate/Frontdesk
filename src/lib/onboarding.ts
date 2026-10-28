import type { PoolClient } from 'pg';
import { INDUSTRIES, type IndustryId } from '../constants';
import { agentTemplatesFor, FAQ_TEMPLATES, SERVICE_TEMPLATES } from '../constants/presets';

/**
 * Automatically seeds an industry-tailored starter kit for a new business.
 * - Active AI Agent (tailored persona, prompt, greeting, voice, goal)
 * - Initial Services (top services with descriptions, durations, prices)
 * - Initial FAQs (top questions and answers tailored to the business)
 * - Agent Service links
 * - Website Widget
 * - Active Modules
 *
 * Checks database-driven templates (template_services, template_faqs, template_agents)
 * first; falls back smoothly to static TypeScript presets if database templates are empty.
 * Fully non-destructive and idempotent: only seeds if empty.
 */
export async function seedBusinessOnboarding(
  client: PoolClient,
  businessId: string,
  businessName: string,
  industryId: IndustryId = 'other',
) {
  const industry = INDUSTRIES.some(entry => entry.id === industryId) ? industryId : 'other';

  // 1. Modules: enable appropriate modules for this industry
  const isRetailOrShop = industry === 'fragrance' || industry === 'retail';
  const defaultModules = isRetailOrShop
    ? ['catalog', 'orders', 'pipeline', 'agents', 'inbox']
    : ['services', 'appointments', 'pipeline', 'agents', 'inbox'];

  await client.query(
    `update businesses
     set modules = array(select distinct m from unnest(coalesce(modules, '{}'::text[]) || $2::text[]) m order by m),
         chat_mode = case when chat_mode = 'auto' then $3 else chat_mode end
     where id = $1`,
    [businessId, defaultModules, isRetailOrShop ? 'shop' : 'listings'],
  );

  // 2. AI Agent: check if one already exists
  const { rows: existingAgents } = await client.query<{ id: string }>(
    'select id from agents where business_id = $1 limit 1',
    [businessId],
  );

  let agentId = existingAgents[0]?.id;

  if (!agentId) {
    // Try database-driven template_agents first
    const { rows: dbAgents } = await client.query<{
      name: string;
      voice: string;
      personality: string;
      greeting: string;
      system_prompt: string;
      agent_role: string;
      sales_style: string;
      sales_goal: string;
    }>(
      `select name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal
       from template_agents
       where template_id = $1
       order by sort_order limit 1`,
      [industry],
    );

    if (dbAgents[0]) {
      const a = dbAgents[0];
      const greeting = a.greeting.replace(/\{business\}/g, businessName);
      const systemPrompt = a.system_prompt.replace(/\{business\}/g, businessName);
      const role = a.agent_role === 'support' ? 'support' : (a.agent_role === 'receptionist' ? 'receptionist' : 'sales');
      const style = a.sales_style === 'assertive' ? 'assertive' : 'consultative';
      const goal = a.sales_goal === 'order' || isRetailOrShop ? 'order' : (a.sales_goal === 'callback' ? 'callback' : (a.sales_goal === 'deposit' ? 'deposit' : 'visit'));

      const { rows: newAgent } = await client.query<{ id: string }>(
        `insert into agents (
           business_id, name, voice, personality, interruption_sensitivity,
           greeting, system_prompt, agent_role, sales_style, sales_goal,
           is_active, template_key
         ) values ($1, $2, $3, $4, 'medium', $5, $6, $7, $8, $9, true, $10)
         returning id`,
        [businessId, a.name, a.voice, a.personality, greeting, systemPrompt, role, style, goal, `${industry}_agent`],
      );
      agentId = newAgent[0]?.id;
    } else {
      // Fallback to static presets
      const templates = agentTemplatesFor(industry);
      const template = templates[0];
      if (template) {
        const greeting = template.greeting.replace(/\{business\}/g, businessName);
        const { rows: newAgent } = await client.query<{ id: string }>(
          `insert into agents (
             business_id, name, voice, personality, interruption_sensitivity,
             greeting, system_prompt, agent_role, sales_style, sales_goal,
             is_active, template_key
           ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11)
           returning id`,
          [
            businessId,
            template.name,
            template.voice,
            template.personality,
            template.interruption,
            greeting,
            template.systemPrompt,
            'sales',
            'consultative',
            isRetailOrShop ? 'order' : 'visit',
            template.key,
          ],
        );
        agentId = newAgent[0]?.id;
      }
    }
  }

  // 3. Services: check if any already exist
  const { rows: existingServices } = await client.query<{ count: string }>(
    'select count(*) from services where business_id = $1',
    [businessId],
  );

  const serviceCount = Number(existingServices[0]?.count ?? 0);
  const createdServiceIds: string[] = [];

  if (serviceCount === 0) {
    // Try database-driven template_services first
    const { rows: dbServices } = await client.query<{
      name: string;
      duration_minutes: number;
      price: number;
      description: string | null;
    }>(
      `select name, duration_minutes, price, description
       from template_services
       where template_id = $1
       order by sort_order limit 5`,
      [industry],
    );

    if (dbServices.length > 0) {
      for (let i = 0; i < dbServices.length; i++) {
        const s = dbServices[i];
        const { rows: sRow } = await client.query<{ id: string }>(
          `insert into services (
             business_id, name, description, category, duration_minutes,
             price_type, price, template_key, sort_order, is_active
           ) values ($1, $2, $3, 'General', $4, 'fixed', $5, $6, $7, true)
           returning id`,
          [businessId, s.name, s.description, s.duration_minutes, s.price, `${industry}_svc_${i}`, (i + 1) * 10],
        );
        if (sRow[0]?.id) createdServiceIds.push(sRow[0].id);
      }
    } else {
      // Fallback to static presets
      const serviceList = SERVICE_TEMPLATES[industry] ?? SERVICE_TEMPLATES.other ?? [];
      const starterServices = serviceList.slice(0, 5);
      for (let i = 0; i < starterServices.length; i++) {
        const s = starterServices[i];
        const { rows: sRow } = await client.query<{ id: string }>(
          `insert into services (
             business_id, name, description, category, duration_minutes,
             price_type, price, template_key, sort_order, is_active
           ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
           returning id`,
          [businessId, s.name, s.description, s.specialty, s.duration, s.priceType, s.price, s.key, (i + 1) * 10],
        );
        if (sRow[0]?.id) createdServiceIds.push(sRow[0].id);
      }
    }
  }

  // 4. Link services to the agent
  if (agentId && createdServiceIds.length > 0) {
    await client.query(
      `insert into agent_services (agent_id, service_id)
       select $1, s.id from services s where s.business_id = $2
       on conflict do nothing`,
      [agentId, businessId],
    );
  }

  // 5. FAQs: check if any already exist
  const { rows: existingFaqs } = await client.query<{ count: string }>(
    'select count(*) from faqs where business_id = $1',
    [businessId],
  );

  const faqCount = Number(existingFaqs[0]?.count ?? 0);
  if (faqCount === 0) {
    // Try database-driven template_faqs first
    const { rows: dbFaqs } = await client.query<{
      question: string;
      answer: string;
      topic: string | null;
    }>(
      `select question, answer, topic
       from template_faqs
       where template_id = $1
       order by sort_order limit 5`,
      [industry],
    );

    if (dbFaqs.length > 0) {
      for (let i = 0; i < dbFaqs.length; i++) {
        const f = dbFaqs[i];
        const question = f.question.replace(/\{business\}/g, businessName);
        const answer = f.answer.replace(/\{business\}/g, businessName);
        await client.query(
          `insert into faqs (business_id, question, answer, category, template_key, is_active)
           values ($1, $2, $3, $4, $5, true)`,
          [businessId, question, answer, f.topic || 'General', `${industry}_faq_${i}`],
        );
      }
    } else {
      // Fallback to static presets
      const faqList = FAQ_TEMPLATES[industry] ?? FAQ_TEMPLATES.other ?? [];
      const starterFaqs = faqList.slice(0, 5);
      for (const f of starterFaqs) {
        const question = f.question.replace(/\{business\}/g, businessName);
        const answer = f.answer.replace(/\{business\}/g, businessName);
        await client.query(
          `insert into faqs (business_id, question, answer, category, template_key, is_active)
           values ($1, $2, $3, $4, $5, true)`,
          [businessId, question, answer, f.topic, f.key],
        );
      }
    }
  }

  // 6. Website Widget: check if any exists
  if (agentId) {
    const { rows: existingWidgets } = await client.query<{ count: string }>(
      'select count(*) from widgets where business_id = $1',
      [businessId],
    );
    if (Number(existingWidgets[0]?.count ?? 0) === 0) {
      await client.query(
        `insert into widgets (business_id, agent_id, name, position, color, greeting, theme, is_active)
         values ($1, $2, $3, 'bottom-right', '#dc2626', $4, 'dark', true)`,
        [businessId, agentId, `${businessName} Widget`, `Hi! Welcome to ${businessName}. How can I assist you today?`],
      );
    }
  }
}

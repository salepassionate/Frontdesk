import type { PoolClient } from 'pg';
import { assertAgentCapacity } from './agents';
import type { BusinessRow } from './api-server';
import { AGENT_TEMPLATES } from '@/constants/presets';
import { SHOP_TEMPLATES, TEMPLATE_SKILL_KEYS, fillTemplate, type ShopTemplate } from '@/constants/shop-templates';

// Server-only: the shop setup wizard (/dashboard/setup, db/shop_setup.sql).

export type SetupChecklist = {
  profile: boolean; products: number; sized: number; agent: boolean; orders: boolean; bot: boolean; owner: boolean;
};

export async function setupState(client: Pick<PoolClient, 'query'>, businessId: string) {
  const { rows } = await client.query<SetupChecklist & { template: string; completed_at: string | null }>(
    `select b.shop_template as template, b.setup_completed_at as completed_at,
            (b.name <> '' and b.phone <> '' and (b.address <> '' or b.city <> '')) as profile,
            (select count(*)::int from catalog_items i where i.business_id = b.id) as products,
            (select count(*)::int from catalog_items i where i.business_id = b.id
               and exists (select 1 from catalog_variants v where v.item_id = i.id and v.business_id = b.id)) as sized,
            exists (select 1 from agents a where a.business_id = b.id and a.is_active) as agent,
            (b.payment_instructions <> '' and b.payment_instructions !~ 'XX') as orders, -- template placeholders (09XX…) don't count
            b.telegram_bot_username <> '' as bot,
            b.telegram_owner_chat_id is not null as owner
     from businesses b where b.id = $1`,
    [businessId],
  );
  const { template, completed_at, ...checklist } = rows[0];
  return { template, completed_at, checklist };
}

/**
 * Applies a shop-type template without ever overwriting what the owner wrote.
 * The rule: a field is filled only when it is empty or still holds text we wrote
 * ourselves (another shop template's default, or an AI Agent Template's original
 * name/greeting), so switching templates in the wizard works too.
 *   - Agent name / greeting: filled when empty or still one of those defaults.
 *     Personality and sales style have no "empty" value, so they follow the name:
 *     they change only when the name was still a default (the agent isn't personalised).
 *     No agent yet: one is created (role sales, goal order).
 *   - Skill texts (frag_consultant, frag_objections, frag_product_types, frag_orders):
 *     filled when empty or still another template's text.
 *   - Delivery fee: only when it is 0. Payment instructions: when empty or another template's text.
 *   - Shop modules (db/modules.sql): the template's are switched on; none is switched off.
 */
export async function applyShopTemplate(client: PoolClient, business: BusinessRow, template: ShopTemplate) {
  const shop = business.name;
  await client.query(
    `update businesses set shop_template = $2, chat_language = $3,
       modules = array(select distinct m from unnest(modules || $4::text[]) m order by m), updated_at = now()
     where id = $1`,
    [business.id, template.key, template.chat_language, template.modules],
  );

  const agentNames = new Set([...SHOP_TEMPLATES.map(entry => entry.agent.name), ...AGENT_TEMPLATES.map(entry => entry.name)]);
  const { rows: agents } = await client.query<{ id: string; name: string; greeting: string }>(
    'select id, name, greeting from agents where business_id = $1 order by created_at limit 1 for update',
    [business.id],
  );
  const agent = agents[0];
  let agentChanged = false;
  if (!agent) {
    await assertAgentCapacity(client, business.id, business.plan);
    await client.query(
      `insert into agents (business_id, name, voice, personality, language, greeting, agent_role, sales_style, sales_goal)
       values ($1, $2, 'marin', $3, $4, $5, 'sales', $6, 'order')`,
      [business.id, template.agent.name, template.agent.personality, template.chat_language,
        fillTemplate(template.agent.greeting, { shop, agent: template.agent.name }), template.agent.sales_style],
    );
    agentChanged = true;
  } else {
    const nameIsDefault = !agent.name.trim() || agentNames.has(agent.name.trim());
    const name = nameIsDefault ? template.agent.name : agent.name;
    const defaultGreetings = new Set([
      ...AGENT_TEMPLATES.map(entry => entry.greeting.replaceAll('{business}', shop)),
      ...SHOP_TEMPLATES.flatMap(entry => [entry.agent.name, agent.name].map(agentName => fillTemplate(entry.agent.greeting, { shop, agent: agentName }))),
    ]);
    const greetingIsDefault = !agent.greeting.trim() || defaultGreetings.has(agent.greeting.trim());
    if (nameIsDefault || greetingIsDefault) {
      await client.query(
        `update agents set name = $3,
           greeting = case when $4 then $5 else greeting end,
           personality = case when $6 then $7 else personality end,
           sales_style = case when $6 then $8 else sales_style end
         where id = $1 and business_id = $2`,
        [agent.id, business.id, name, greetingIsDefault, fillTemplate(template.agent.greeting, { shop, agent: name }),
          nameIsDefault, template.agent.personality, template.agent.sales_style],
      );
      agentChanged = true;
    }
  }

  let skills = 0;
  for (const key of TEMPLATE_SKILL_KEYS) {
    const defaults = SHOP_TEMPLATES.map(entry => entry.skills[key]);
    const { rowCount } = await client.query(
      `insert into business_skills (business_id, skill_key, content, enabled)
       select $1, s.key, $3, true from skills s where s.key = $2
       on conflict (business_id, skill_key) where skill_key is not null do update set content = excluded.content, updated_at = now()
       where business_skills.content = '' or business_skills.content = any($4::text[])`,
      [business.id, key, template.skills[key], defaults],
    );
    skills += rowCount ?? 0;
  }

  const defaultPayments = SHOP_TEMPLATES.map(entry => fillTemplate(entry.payment_instructions, { shop }));
  await client.query(
    `update businesses set
       delivery_fee = case when delivery_fee = 0 then $2 else delivery_fee end,
       payment_instructions = case when payment_instructions = '' or payment_instructions = any($4::text[]) then $3 else payment_instructions end
     where id = $1`,
    [business.id, template.delivery_fee, fillTemplate(template.payment_instructions, { shop }), defaultPayments],
  );
  return { agent: agentChanged, skills };
}

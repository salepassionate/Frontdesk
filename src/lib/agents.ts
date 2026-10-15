import type { PoolClient } from 'pg';
import { HttpError } from './api-server';
import { AGENT_ROLES, INTERRUPTION_LEVELS, LANGUAGES, PERSONALITIES, PLANS, SALES_GOALS, SALES_STYLES, VOICES, type PlanId } from '@/constants';

// Server-only helpers for the AI agents API.

export const AGENT_COLUMNS = `id, name, voice, personality, interruption_sensitivity, language, greeting, system_prompt,
  agent_role, sales_style, sales_goal, is_active, template_key, created_at,
  coalesce((select array_agg(service_id) from agent_services where agent_id = agents.id), '{}') as service_ids`;

export type AgentInput = {
  name: string; voice: string; personality: string; interruption_sensitivity: string;
  language: string; greeting: string; system_prompt: string; agent_role: string; sales_style: string; sales_goal: string;
};

export function parseAgent(body: Record<string, unknown>): AgentInput {
  const name = String(body.name ?? '').trim();
  if (!name || name.length > 80) throw new HttpError(400, 'Agent name is required (max 80 characters).');
  const pick = <T extends readonly string[]>(value: unknown, options: T, label: string) => {
    if (!options.includes(String(value))) throw new HttpError(400, `Choose a ${label}.`);
    return String(value);
  };
  const greeting = String(body.greeting ?? '').trim();
  const systemPrompt = String(body.system_prompt ?? '').trim();
  if (greeting.length > 1000) throw new HttpError(400, 'Greeting is too long.');
  if (systemPrompt.length > 8000) throw new HttpError(400, 'System prompt is too long.');
  return {
    name,
    voice: pick(body.voice, VOICES, 'voice'),
    personality: pick(body.personality, PERSONALITIES, 'personality'),
    interruption_sensitivity: pick(body.interruption_sensitivity, INTERRUPTION_LEVELS, 'interruption sensitivity'),
    language: pick(body.language, LANGUAGES.map(language => language.code), 'language'),
    greeting,
    system_prompt: systemPrompt,
    // Older forms do not send these: keep the defaults (a consultative sales agent aiming for a visit).
    agent_role: body.agent_role === undefined ? 'sales' : pick(body.agent_role, AGENT_ROLES.map(role => role.id), 'role'),
    sales_style: body.sales_style === undefined ? 'consultative' : pick(body.sales_style, SALES_STYLES.map(style => style.id), 'sales style'),
    sales_goal: body.sales_goal === undefined ? 'visit' : pick(body.sales_goal, SALES_GOALS.map(goal => goal.id), 'sales goal'),
  };
}

/** Throws the plan-limit error when the business already has its maximum number of agents. */
export async function assertAgentCapacity(client: PoolClient, businessId: string, plan: PlanId) {
  const max = PLANS[plan].agents;
  const { rows } = await client.query<{ count: string }>('select count(*) from agents where business_id = $1', [businessId]);
  const count = Number(rows[0].count);
  if (count >= max) throw new HttpError(402, `Agent limit reached (${count}/${max}) on ${PLANS[plan].name} plan`);
}

export async function setAgentServices(client: PoolClient, businessId: string, agentId: string, serviceIds: unknown) {
  if (!Array.isArray(serviceIds)) return;
  await client.query('delete from agent_services where agent_id = $1', [agentId]);
  await client.query(
    `insert into agent_services (agent_id, service_id)
     select $1, s.id from services s where s.business_id = $2 and s.id = any($3::uuid[])`,
    [agentId, businessId, serviceIds.filter(id => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id))],
  );
}

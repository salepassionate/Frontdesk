import type { PoolClient } from 'pg';
import { HttpError } from './api-server';
import { query } from './db';
import { AGENT_ROLES, INTERRUPTION_LEVELS, LANGUAGES, PERSONALITIES, PLANS, SALES_GOALS, SALES_STYLES, VOICES, type PlanId } from '@/constants';

// Server-only helpers for the AI agents API.

export const AGENT_COLUMNS = `id, name, voice, personality, interruption_sensitivity, language, greeting, system_prompt,
  agent_role, sales_style, sales_goal, is_active, template_key, created_at,
  llm_model, llm_fallbacks, temperature::float as temperature,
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

const PERSONA_COLUMNS = `name, voice, personality, interruption_sensitivity, language, greeting, system_prompt, agent_role, sales_style, sales_goal`;

/**
 * Partial update of the business's one active AI agent (the assumption the rest of this codebase
 * already makes — see e.g. receptionist/owner/tools.py's `WHERE business_id = %s AND is_active = true`).
 * `patch` only needs to carry the fields actually changing — it's merged onto the current row
 * before validation, since parseAgent() requires every field to be present and valid.
 */
export async function updateActiveAgentPersona(businessId: string, patch: Partial<AgentInput>) {
  const [current] = await query<AgentInput & { id: string }>(
    `select id, ${PERSONA_COLUMNS} from agents where business_id = $1 and is_active = true limit 1`,
    [businessId],
  );
  if (!current) throw new HttpError(404, 'No active AI agent found for this business.');
  const agent = parseAgent({ ...current, ...patch });
  await query(
    `update agents set name = $2, voice = $3, personality = $4, interruption_sensitivity = $5, language = $6,
       greeting = $7, system_prompt = $8, agent_role = $9, sales_style = $10, sales_goal = $11
     where id = $1`,
    [current.id, agent.name, agent.voice, agent.personality, agent.interruption_sensitivity, agent.language,
      agent.greeting, agent.system_prompt, agent.agent_role, agent.sales_style, agent.sales_goal],
  );
  return agent;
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

const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/;

/** AI model name; '' = the platform default. */
export function parseModel(value: unknown, label = 'model') {
  const model = String(value ?? '').trim();
  if (model && !MODEL_NAME.test(model)) throw new HttpError(400, `That ${label} name does not look right, e.g. gemini-3.5-flash.`);
  return model;
}

/** The model, fallback and creativity settings of an agent edit; fields left out stay as they are (undefined). */
export function parseLlm(body: Record<string, unknown>) {
  const result: { llm_model?: string; llm_fallbacks?: string[]; temperature?: number | null } = {};
  if (body.llm_model !== undefined) result.llm_model = parseModel(body.llm_model);
  if (body.llm_fallbacks !== undefined) {
    if (!Array.isArray(body.llm_fallbacks)) throw new HttpError(400, 'Fallback models must be a list.');
    const fallbacks = [...new Set(body.llm_fallbacks.map(entry => parseModel(entry, 'fallback model')).filter(Boolean))];
    if (fallbacks.length > 5) throw new HttpError(400, 'Choose at most 5 fallback models.');
    result.llm_fallbacks = fallbacks;
  }
  if (body.temperature !== undefined) {
    if (body.temperature === null || body.temperature === '') result.temperature = null;
    else {
      const value = Number(body.temperature);
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new HttpError(400, 'Creativity must be between 0 and 1.');
      result.temperature = Math.round(value * 100) / 100;
    }
  }
  return result;
}

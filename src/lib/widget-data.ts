import { HttpError } from './api-server';
import { query } from './db';
import { termsFor } from '@/constants';

// Server-only: what a public voice widget needs to know about a business.

const UUID = /^[0-9a-f-]{36}$/i;

export type WidgetAgent = { id: string; name: string; greeting: string; voice: string; personality: string };
export type WidgetService = { id: string; name: string; description: string; duration_minutes: number; price_type: string; price: number; price_max: number | null };

export async function loadWidgetData(businessId: string, agentId?: string | null) {
  if (!UUID.test(businessId) || (agentId && !UUID.test(agentId))) throw new HttpError(400, 'Invalid widget configuration.');
  const [business] = await query<{ id: string; name: string; industry_id: string; timezone: string; currency: string; is_active: boolean }>(
    'select id, name, industry_id, timezone, currency, is_active from businesses where id = $1', [businessId],
  );
  if (!business || !business.is_active) throw new HttpError(404, 'This business is not available.');
  const [agent] = await query<WidgetAgent>(
    agentId
      ? 'select id, name, greeting, voice, personality from agents where id = $2 and business_id = $1 and is_active'
      : 'select id, name, greeting, voice, personality from agents where business_id = $1 and is_active order by created_at limit 1',
    agentId ? [businessId, agentId] : [businessId],
  );
  // Only services assigned to the agent; all active services when none are assigned.
  let services = agent ? await query<WidgetService>(
    `select s.id, s.name, s.description, s.duration_minutes, s.price_type, s.price::float as price, s.price_max::float as price_max
     from services s join agent_services a on a.service_id = s.id
     where a.agent_id = $1 and s.is_active order by s.sort_order, s.name`, [agent.id],
  ) : [];
  if (!services.length) {
    services = await query<WidgetService>(
      `select id, name, description, duration_minutes, price_type, price::float as price, price_max::float as price_max
       from services where business_id = $1 and is_active order by sort_order, name`, [businessId],
    );
  }
  const hours = await query<{ day_of_week: number; is_open: boolean }>(
    'select day_of_week, is_open from business_hours where business_id = $1', [businessId],
  );
  return {
    business: { id: business.id, name: business.name, industry_id: business.industry_id, timezone: business.timezone, currency: business.currency },
    terms: termsFor(business.industry_id),
    agent: agent ?? null,
    services,
    closedDays: hours.filter(row => !row.is_open).map(row => row.day_of_week),
  };
}

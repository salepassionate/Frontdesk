import { findBusiness, HttpError, fail, ok, readJson } from '@/lib/api-server';
import { currentUser } from '@/lib/auth';
import { createVoiceToken, livekitConfigured, type VoiceDispatch } from '@/lib/livekit';
import { cleanSource } from '@/lib/traffic';
import { loadWidgetData } from '@/lib/widget-data';

const SOURCES: VoiceDispatch['source'][] = ['widget', 'studio', 'item', 'website', 'demo'];

// Starts a browser voice call: returns a LiveKit token whose room dispatches
// the receptionist worker with this business and agent.
export async function POST(request: Request) {
  try {
    if (!livekitConfigured()) throw new HttpError(503, 'Voice calls are not configured on this server.');
    const body = await readJson(request);
    const data = await loadWidgetData(String(body.businessId ?? ''), body.agentId ? String(body.agentId) : null);
    if (!data.agent) throw new HttpError(409, 'This business has no active AI agent yet.');
    const source = SOURCES.includes(body.source) ? body.source : 'widget';
    // "owner" unlocks privileged tools (BusinessCopilot action cards); it is never
    // taken from the request body — only a signed-in owner/manager of THIS business gets it.
    const user = await currentUser();
    const membership = user ? await findBusiness(user.id) : null;
    const role = membership && membership.id === data.business.id && membership.role !== 'sales' ? 'owner' : 'customer';
    const session = await createVoiceToken({
      business_id: data.business.id,
      agent_id: data.agent.id,
      channel: 'web',
      source,
      role,
      ...(body.currentRoute ? { current_route: String(body.currentRoute) } : {}),
      ...(typeof body.itemId === 'string' && /^[0-9a-f-]{36}$/i.test(body.itemId) ? { item_id: body.itemId } : {}),
      ...(cleanSource(body.trafficSource) ? { traffic_source: cleanSource(body.trafficSource) } : {}),
    });
    return ok({ ...session, agent: { id: data.agent.id, name: data.agent.name } });
  } catch (error) { return fail(error); }
}

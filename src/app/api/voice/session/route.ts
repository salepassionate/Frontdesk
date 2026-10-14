import { HttpError, fail, ok, readJson } from '@/lib/api-server';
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
    const session = await createVoiceToken({
      business_id: data.business.id, agent_id: data.agent.id, channel: 'web', source,
      ...(typeof body.itemId === 'string' && /^[0-9a-f-]{36}$/i.test(body.itemId) ? { item_id: body.itemId } : {}),
      ...(cleanSource(body.trafficSource) ? { traffic_source: cleanSource(body.trafficSource) } : {}),
    });
    return ok({ ...session, agent: { id: data.agent.id, name: data.agent.name } });
  } catch (error) { return fail(error); }
}

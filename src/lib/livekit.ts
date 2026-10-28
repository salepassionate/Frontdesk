import { randomUUID } from 'node:crypto';
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';

// Server-only: LiveKit access tokens for browser voice calls. The token also
// dispatches the Python receptionist worker (AIReceptionist, agent name
// RECEPTIONIST_AGENT_NAME) into the room with the business/agent to load.

export type VoiceDispatch = {
  business_id: string;
  agent_id: string;
  channel: 'web';
  source: 'widget' | 'studio' | 'item' | 'website' | 'demo';
  item_id?: string;
  traffic_source?: string; // first-touch source for the buyer's journey card
  role?: 'owner' | 'customer';
  current_route?: string;
};

export function livekitConfigured() {
  return Boolean(process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET && process.env.NEXT_PUBLIC_LIVEKIT_URL);
}

export async function createVoiceToken(dispatch: VoiceDispatch) {
  const room = `call-${dispatch.business_id.slice(0, 8)}-${randomUUID().slice(0, 8)}`;
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
    identity: `caller-${randomUUID().slice(0, 12)}`,
    name: 'Caller',
    ttl: '15m',
  });
  token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true });
  token.roomConfig = new RoomConfiguration({
    agents: [new RoomAgentDispatch({
      agentName: process.env.RECEPTIONIST_AGENT_NAME || 'receptionist',
      metadata: JSON.stringify(dispatch),
    })],
  });
  return { url: process.env.NEXT_PUBLIC_LIVEKIT_URL as string, token: await token.toJwt(), room };
}

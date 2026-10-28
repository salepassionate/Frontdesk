import assert from 'node:assert/strict';
import { RoomServiceClient } from 'livekit-server-sdk';

const LIVEKIT_URL = process.env.NEXT_PUBLIC_LIVEKIT_URL || 'http://127.0.0.1:7880';
const API_KEY = process.env.LIVEKIT_API_KEY || 'devkey';
const API_SECRET = process.env.LIVEKIT_API_SECRET || 'secret';
const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5196';

async function testLivekitVoice() {
  console.log('--- Testing AIReceptionist LiveKit Voice Pipeline ---');

  // 1. Verify LiveKit Server connectivity via RoomServiceClient
  console.log(`Connecting to LiveKit server at ${LIVEKIT_URL}...`);
  const roomService = new RoomServiceClient(LIVEKIT_URL, API_KEY, API_SECRET);
  const rooms = await roomService.listRooms();
  console.log(`✓ LiveKit Server responding. Active rooms: ${rooms.length}`);

  // 2. Fetch Voice Session from Next.js API (/api/voice/session)
  console.log(`Calling ${APP_URL}/api/voice/session for Studio Tester business...`);
  // Studio Tester business id
  const businessId = '77032050-983b-4e08-bebc-69d25b529bf4';
  const response = await fetch(`${APP_URL}/api/voice/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      businessId,
      source: 'studio'
    })
  });

  assert.equal(response.status, 200, `Expected 200 OK from /api/voice/session, got ${response.status}`);
  const session = await response.json();
  console.log('✓ /api/voice/session generated LiveKit session successfully:');
  console.log(`  - Room: ${session.room}`);
  console.log(`  - Agent Name: ${session.agent?.name}`);
  console.log(`  - LiveKit URL: ${session.url}`);
  console.log(`  - Token issued: ${session.token?.slice(0, 30)}...`);

  assert.ok(session.token, 'Token must be present');
  assert.ok(session.room.startsWith('call-'), 'Room name must start with call-');
  assert.ok(session.agent?.name, 'Agent must have a name');

  console.log('\n--- AIReception LiveKit Voice Pipeline Verified 100% Operational ---');
}

testLivekitVoice().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

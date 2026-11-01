import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's get_recent_call_transcripts tool. Authenticated with the shared
// INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const limit = Math.min(Number(body.limit) || 3, 20);

    const convs = await query<{ id: string; caller_name: string; caller_phone: string; sentiment: string }>(
      `select id, caller_name, caller_phone, sentiment
       from conversations where business_id = $1 order by started_at desc limit $2`,
      [businessId, limit],
    );

    const transcripts = [];
    for (const c of convs) {
      const msgs = await query<{ role: string; content: string }>(
        `select role, content from conversation_messages where conversation_id = $1 order by created_at asc limit 15`,
        [c.id],
      );
      transcripts.push({
        callId: c.id,
        caller: c.caller_name || c.caller_phone || 'Web Visitor',
        sentiment: c.sentiment || 'neutral',
        dialogue: msgs.length
          ? msgs.map(m => `${m.role.charAt(0).toUpperCase()}${m.role.slice(1)}: ${m.content}`)
          : ['(Call initiated, no audible dialogue captured)'],
      });
    }
    return ok({ transcripts });
  } catch (error) { return fail(error); }
}

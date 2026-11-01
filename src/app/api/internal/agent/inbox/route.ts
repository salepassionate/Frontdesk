import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { listChats } from '@/lib/inbox';

// Called by Owner Jarvis's get_inbox tool. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    return ok({ chats: await listChats(businessId) });
  } catch (error) { return fail(error); }
}

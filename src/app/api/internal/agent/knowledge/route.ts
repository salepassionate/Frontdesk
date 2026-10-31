import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { createKnowledgeItem } from '@/lib/knowledge';

// Called by Owner Jarvis when the owner approves a "save this policy/FAQ" action card.
// Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const item = await createKnowledgeItem(businessId, body);
    return ok({ item }, 201);
  } catch (error) { return fail(error); }
}

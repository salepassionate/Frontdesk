import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { listKnowledgeBase } from '@/lib/knowledge';

// Called by Owner Jarvis's get_knowledge_base tool. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const search = String(body.search ?? '');
    const limit = Number(body.limit) || 20;
    return ok({ items: await listKnowledgeBase(businessId, search, limit) });
  } catch (error) { return fail(error); }
}

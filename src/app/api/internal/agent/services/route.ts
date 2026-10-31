import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { createService } from '@/lib/services';

// Called by Owner Jarvis (AIReceptionist) when the owner approves a "create new service" action
// card. Authenticated with the shared INTERNAL_API_SECRET, same as /api/internal/events.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const service = await createService(businessId, body);
    return ok({ service }, 201);
  } catch (error) { return fail(error); }
}

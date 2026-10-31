import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { updateService } from '@/lib/services';

// Called by Owner Jarvis when the owner approves a "change this service's price/details" action
// card. `patch` only needs the fields actually changing (e.g. just `price`) — updateService()
// merges it onto the current row. Authenticated with the shared INTERNAL_API_SECRET.

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    requireInternalSecret(request);
    const { id } = await params;
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const service = await updateService(businessId, id, body);
    return ok({ service });
  } catch (error) { return fail(error); }
}

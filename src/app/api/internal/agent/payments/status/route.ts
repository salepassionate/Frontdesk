import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { getChapaStatus } from '@/lib/chapa';

// Called by Owner Jarvis's get_payment_status tool. Authenticated with the shared INTERNAL_API_SECRET.

export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    return ok(await getChapaStatus(businessId));
  } catch (error) { return fail(error); }
}

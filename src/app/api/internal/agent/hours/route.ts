import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { updateBusinessHoursDay } from '@/lib/hours';

// Called by Owner Jarvis when the owner approves an "update today's/this day's hours" action
// card. Only one day is sent — updateBusinessHoursDay() merges it with the other six.
// Authenticated with the shared INTERNAL_API_SECRET.

export async function PATCH(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    await updateBusinessHoursDay(businessId, { day: body.day, is_open: body.is_open, open: body.open, close: body.close });
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

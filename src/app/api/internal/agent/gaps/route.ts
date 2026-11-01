import { fail, HttpError, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { query } from '@/lib/db';

// Called by Owner Jarvis's report_capability_gap tool whenever it has no tool for something the
// owner asked. Authenticated with the shared INTERNAL_API_SECRET. Best-effort telemetry, not an
// action - there's nothing for the owner to approve here.
export async function POST(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const requestText = String(body.request ?? '').trim().slice(0, 500);
    if (!requestText) throw new HttpError(400, 'request is required.');

    await query('insert into jarvis_capability_gaps (business_id, request_text) values ($1, $2)', [businessId, requestText]);
    return ok({ logged: true });
  } catch (error) { return fail(error); }
}

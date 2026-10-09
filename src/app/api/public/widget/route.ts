import { HttpError, fail, ok } from '@/lib/api-server';
import { loadWidgetData } from '@/lib/widget-data';

// Public: business, agent and bookable services for a voice widget.
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const businessId = params.get('businessId');
    if (!businessId) throw new HttpError(400, 'businessId is required.');
    return ok(await loadWidgetData(businessId, params.get('agentId')));
  } catch (error) { return fail(error); }
}

import { HttpError, fail, ok } from '@/lib/api-server';
import { availableSlots } from '@/lib/availability';
import { query } from '@/lib/db';

// Public: free 30-minute slots for a day ("Pick a Time").
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const businessId = params.get('businessId') ?? '';
    const date = params.get('date') ?? '';
    const serviceId = params.get('serviceId');
    if (!/^[0-9a-f-]{36}$/i.test(businessId)) throw new HttpError(400, 'Invalid business.');
    let duration = 30;
    if (serviceId) {
      const [service] = await query<{ duration_minutes: number }>(
        'select duration_minutes from services where id = $1 and business_id = $2 and is_active', [serviceId, businessId],
      );
      if (!service) throw new HttpError(404, 'Service not found.');
      duration = service.duration_minutes;
    }
    return ok({ slots: await availableSlots(businessId, date, duration), duration });
  } catch (error) { return fail(error); }
}

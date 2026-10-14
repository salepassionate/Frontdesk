import { HttpError, fail, findBusiness, ok, readJson } from '@/lib/api-server';
import { currentUser } from '@/lib/auth';
import { sourcedTransaction } from '@/lib/db';
import { cleanSource } from '@/lib/traffic';
import { appointmentBooked } from '@/lib/events';

// Form bookings: the widget "Book" tab and the Agent Studio manual booking.
// The database trigger enforces business hours, future-only and no overlaps.
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const businessId = String(body.businessId ?? '');
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim();
    const phone = String(body.phone ?? '').trim().slice(0, 40);
    const start = new Date(String(body.start ?? ''));
    if (!/^[0-9a-f-]{36}$/i.test(businessId)) throw new HttpError(400, 'Invalid business.');
    if (name.length < 2 || name.length > 120) throw new HttpError(400, 'Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
    if (Number.isNaN(start.getTime())) throw new HttpError(400, 'Pick a time slot.');

    // An owner booking from their own Agent Studio is a dashboard booking.
    const user = await currentUser();
    const ownBusiness = user ? await findBusiness(user.id) : null;
    const source = ownBusiness?.id === businessId ? 'dashboard' : 'form';

    const appointment = await sourcedTransaction(source === 'dashboard' ? 'walk_in' : cleanSource(body.trafficSource), async client => {
      const business = (await client.query<{ is_active: boolean }>(
        'select is_active from businesses where id = $1', [businessId],
      )).rows[0];
      if (!business?.is_active) throw new HttpError(404, 'This business is not available.');
      let service: { id: string; name: string; duration_minutes: number } | undefined;
      if (body.serviceId) {
        service = (await client.query(
          'select id, name, duration_minutes from services where id = $1 and business_id = $2 and is_active', [body.serviceId, businessId],
        )).rows[0];
        if (!service) throw new HttpError(404, 'That service is no longer available.');
      }
      // Item page "Schedule": a General Appointment with the item as the interest.
      let item: { id: string; title: string } | undefined;
      if (body.itemId) {
        item = (await client.query(
          `select id, title from catalog_items where id = $1 and business_id = $2 and status <> 'inactive'`, [body.itemId, businessId],
        )).rows[0];
        if (!item) throw new HttpError(404, 'That item is no longer available.');
      }
      const agentId = body.agentId && /^[0-9a-f-]{36}$/i.test(body.agentId)
        ? (await client.query('select id from agents where id = $1 and business_id = $2', [body.agentId, businessId])).rows[0]?.id ?? null
        : null;
      const conversation = (await client.query<{ id: string }>(
        `insert into conversations (business_id, agent_id, caller_name, caller_phone, caller_email, source, status, booked, ended_at)
         values ($1, $2, $3, $4, $5, 'form', 'completed', true, now()) returning id`,
        [businessId, agentId, name, phone, email],
      )).rows[0];
      const row = (await client.query<{ id: string; scheduled_at: Date; ends_at: Date }>(
        `insert into appointments (business_id, agent_id, service_id, conversation_id, service_name, interest, customer_name,
           customer_email, customer_phone, budget, notes, scheduled_at, duration_minutes, status, source, item_id)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'confirmed', $14, $15)
         returning id, scheduled_at, ends_at`,
        [businessId, agentId, service?.id ?? null, conversation.id, service?.name ?? 'General Appointment',
          item?.title ?? String(body.interest ?? '').slice(0, 200), name, email, phone, String(body.budget ?? '').slice(0, 80),
          String(body.notes ?? '').slice(0, 1000), start, service?.duration_minutes ?? 30, source, item?.id ?? null],
      )).rows[0];
      return row;
    });
    const emailed = await appointmentBooked(appointment.id);
    return ok({ appointment, emailed }, 201);
  } catch (error) { return fail(error); }
}

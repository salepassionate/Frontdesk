import { timingSafeEqual } from 'node:crypto';
import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { appointmentBooked } from '@/lib/events';

// Called by the Python voice receptionist after it writes an appointment, so
// voice bookings get the same notification and emails as form bookings.
// Authenticated with the shared INTERNAL_API_SECRET (x-internal-secret header).

function authorized(request: Request) {
  const expected = process.env.INTERNAL_API_SECRET ?? '';
  const given = request.headers.get('x-internal-secret') ?? '';
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function POST(request: Request) {
  try {
    if (!authorized(request)) throw new HttpError(401, 'Unauthorized.');
    const body = await readJson(request);
    const appointmentId = String(body.appointmentId ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(appointmentId)) throw new HttpError(400, 'Invalid appointment.');
    if (body.type !== 'appointment_booked') throw new HttpError(400, 'Unknown event type.');
    return ok({ emailed: await appointmentBooked(appointmentId) });
  } catch (error) { return fail(error); }
}

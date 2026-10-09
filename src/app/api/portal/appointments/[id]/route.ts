import { HttpError, fail, ok, readJson, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { appointmentCancelled, appointmentRescheduled } from '@/lib/events';
import { ownAppointment } from '@/lib/portal';

type Params = { params: Promise<{ id: string }> };

/**
 * Client actions on their own appointment (APP_SPEC F2, Flows 10–11):
 *   { action: 'reschedule', start } → new time, status back to pending
 *   { action: 'cancel' }            → cancelled
 * Each emails the client and the business and notifies the dashboard.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const appointment = await ownAppointment(user.email, id);
    if (appointment.status === 'completed' || appointment.status === 'cancelled') {
      throw new HttpError(400, `This appointment is already ${appointment.status}.`);
    }
    if (new Date(appointment.scheduled_at).getTime() < Date.now()) throw new HttpError(400, 'This appointment has already started.');
    const body = await readJson(request);

    if (body.action === 'reschedule') {
      const start = new Date(String(body.start ?? ''));
      if (Number.isNaN(start.getTime())) throw new HttpError(400, 'Pick a new time slot.');
      // The trigger re-checks hours/future; the exclusion constraint, overlaps.
      await query(`update appointments set scheduled_at = $1, status = 'pending' where id = $2`, [start, id]);
      return ok({ emailed: await appointmentRescheduled(id, new Date(appointment.scheduled_at)) });
    }
    if (body.action === 'cancel') {
      await query(`update appointments set status = 'cancelled' where id = $1`, [id]);
      return ok({ emailed: await appointmentCancelled(id, 'customer') });
    }
    throw new HttpError(400, 'Unknown action.');
  } catch (error) { return fail(error); }
}

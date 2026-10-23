import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query, transaction } from '@/lib/db';
import { appointmentCancelled, appointmentCompleted, appointmentRescheduled, cashPaymentRecorded } from '@/lib/events';

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const;
type Status = (typeof STATUSES)[number];

type Row = { id: string; status: Status; scheduled_at: Date; payment_status: string };

/**
 * Dashboard actions on one appointment (APP_SPEC C10–C11, Flow 13):
 *   { action: 'status', status }          status select / Mark Complete / Cancel
 *   { action: 'reschedule', scheduledAt } inline datetime-local
 *   { action: 'cash', amount }            Mark as Cash Paid → Confirm Cash
 * Completed and cancelled appointments are final. Returns who was emailed.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const { id } = await params;
    const body = await readJson(request);
    const [current] = await query<Row>(
      'select id, status, scheduled_at, payment_status from appointments where id = $1 and business_id = $2',
      [id, business.id],
    );
    if (!current) throw new HttpError(404, 'Appointment not found.');
    const final = current.status === 'completed' || current.status === 'cancelled';

    if (body.action === 'status') {
      const status = body.status as Status;
      if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
      if (status === current.status) return ok({ emailed: [] });
      if (final) throw new HttpError(400, `This appointment is already ${current.status}.`);
      await query('update appointments set status = $1 where id = $2', [status, id]);
      const emailed = status === 'completed' ? await appointmentCompleted(id)
        : status === 'cancelled' ? await appointmentCancelled(id, 'business')
          : [];
      return ok({ emailed });
    }

    if (body.action === 'reschedule') {
      if (final) throw new HttpError(400, `This appointment is already ${current.status}.`);
      const start = new Date(String(body.scheduledAt ?? ''));
      if (Number.isNaN(start.getTime())) throw new HttpError(400, 'Pick a new date and time.');
      if (start.getTime() === new Date(current.scheduled_at).getTime()) return ok({ emailed: [] });
      // The trigger re-checks business hours/future-only; the constraint, overlaps.
      await query('update appointments set scheduled_at = $1 where id = $2', [start, id]);
      return ok({ emailed: await appointmentRescheduled(id, current.scheduled_at) });
    }

    if (body.action === 'cash') {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) throw new HttpError(400, 'Enter the cash amount received.');
      if (current.payment_status !== 'unpaid') throw new HttpError(400, 'This appointment is already paid.');
      await transaction(async client => {
        await client.query(
          `update appointments set payment_status = 'cash', payment_method = 'cash', amount_paid = $1 where id = $2`,
          [amount, id],
        );
        await client.query(
          `insert into payments (business_id, kind, amount, currency, payer_email, description)
           select business_id, 'cash', $1, $2, customer_email, 'Cash payment for ' || coalesce(nullif(service_name, ''), 'appointment')
           from appointments where id = $3`,
          [amount, business.currency, id],
        );
      });
      await cashPaymentRecorded(id, amount);
      return ok({ emailed: [] });
    }

    throw new HttpError(400, 'Unknown action.');
  } catch (error) { return fail(error); }
}

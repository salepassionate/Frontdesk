import { HttpError, fail, ok, readJson, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { cashPaymentSelected } from '@/lib/events';
import { startCheckout } from '@/lib/payments';
import { ownAppointment } from '@/lib/portal';

type Params = { params: Promise<{ id: string }> };

/**
 * "Pay for Appointment" (APP_SPEC F2, Flow 12):
 *   { method: 'cash' }   — client will pay at the visit; the business is notified
 *                          and later marks it paid in the dashboard.
 *   { method: 'online' } — starts a Chapa payment on the business's account for
 *                          the service price; lib/payments.ts records it.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const appointment = await ownAppointment(user.email, id);
    if (appointment.payment_status !== 'unpaid') throw new HttpError(400, 'This appointment is already paid.');
    if (appointment.status === 'cancelled') throw new HttpError(400, 'This appointment is cancelled.');
    const { method } = await readJson(request);

    if (method === 'cash') {
      await query(`update appointments set payment_method = 'cash' where id = $1`, [id]);
      await cashPaymentSelected(id, appointment.amount_due);
      return ok({ method: 'cash' });
    }
    if (method !== 'online') throw new HttpError(400, 'Choose how to pay.');
    if (!appointment.amount_due) throw new HttpError(400, 'The business has not set a price for this appointment yet — pay in person instead.');
    if (!appointment.payments_enabled) throw new HttpError(400, `${appointment.business_name} does not take online payments yet — pay in person instead.`);
    const service = appointment.service_name || 'General Appointment';
    const checkoutUrl = await startCheckout({
      businessId: appointment.business_id, payee: 'business', kind: 'appointment',
      amount: appointment.amount_due, currency: appointment.currency,
      details: { appointment_id: id, email: user.email, service },
      returnPath: '/portal/appointments',
      customer: { email: user.email, name: user.full_name, phone: appointment.customer_phone },
      title: 'Appointment', description: service,
    });
    return ok({ method: 'online', checkoutUrl });
  } catch (error) { return fail(error); }
}

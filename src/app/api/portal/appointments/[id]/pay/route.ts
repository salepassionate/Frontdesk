import { HttpError, fail, ok, readJson, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { cashPaymentSelected } from '@/lib/events';
import { ownAppointment } from '@/lib/portal';
import { tenantStripe, toMinorUnits } from '@/lib/stripe';

type Params = { params: Promise<{ id: string }> };

/**
 * "Pay for Appointment" (APP_SPEC F2, Flow 12):
 *   { method: 'cash' }   — client will pay at the visit; the business is notified
 *                          and later marks it paid in the dashboard.
 *   { method: 'online' } — starts a Stripe payment on the business's account for
 *                          the service price; /pay/confirm records it.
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
    const tenant = await tenantStripe(appointment.business_id);
    if (!tenant) throw new HttpError(400, `${appointment.business_name} does not take online payments yet — pay in person instead.`);
    const intent = await tenant.stripe.paymentIntents.create({
      amount: toMinorUnits(appointment.amount_due, appointment.currency),
      currency: appointment.currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      receipt_email: user.email,
      description: `Appointment: ${appointment.service_name || 'General Appointment'}`.slice(0, 200),
      metadata: { kind: 'appointment', appointment_id: id, business_id: appointment.business_id },
    });
    return ok({ method: 'online', clientSecret: intent.client_secret, publishableKey: tenant.publishableKey, amount: appointment.amount_due });
  } catch (error) {
    if (error && typeof error === 'object' && 'type' in error && String(error.type).startsWith('Stripe')) {
      return fail(new HttpError(400, `Payment could not start: ${(error as unknown as Error).message}`));
    }
    return fail(error);
  }
}

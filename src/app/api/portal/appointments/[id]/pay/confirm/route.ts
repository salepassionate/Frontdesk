import { HttpError, fail, ok, readJson, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { appointmentPaidOnline } from '@/lib/events';
import { ownAppointment } from '@/lib/portal';
import { fromMinorUnits, tenantStripe } from '@/lib/stripe';

type Params = { params: Promise<{ id: string }> };

// After the Payment Element succeeds: verify with Stripe, then mark the
// appointment paid once (repeat calls change nothing).
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const appointment = await ownAppointment(user.email, id);
    const intentId = String((await readJson(request)).paymentIntentId ?? '');
    if (!/^pi_[A-Za-z0-9]+$/.test(intentId)) throw new HttpError(400, 'Invalid payment.');
    const tenant = await tenantStripe(appointment.business_id);
    if (!tenant) throw new HttpError(400, 'Online payments are not set up for this business.');
    const intent = await tenant.stripe.paymentIntents.retrieve(intentId);
    if (intent.metadata.appointment_id !== id) throw new HttpError(400, 'This payment is for a different appointment.');
    if (intent.status !== 'succeeded') throw new HttpError(402, `Payment not completed (${intent.status.replaceAll('_', ' ')}).`);
    const amount = fromMinorUnits(intent.amount_received, intent.currency);

    const updated = await transaction(async client => {
      const rows = (await client.query(
        `update appointments set payment_status = 'paid', payment_method = 'online', amount_paid = $1
         where id = $2 and payment_status <> 'paid' returning id`,
        [amount, id],
      )).rows;
      if (rows.length) {
        await client.query(
          `insert into payments (business_id, kind, amount, currency, stripe_payment_intent_id, payer_email, description)
           values ($1, 'appointment', $2, $3, $4, $5, $6)`,
          [appointment.business_id, amount, appointment.currency, intent.id, user.email, `Appointment: ${appointment.service_name || 'General Appointment'}`],
        );
      }
      return rows.length > 0;
    });
    return ok({ ref: intent.id, emailed: updated ? await appointmentPaidOnline(id, amount) : [] });
  } catch (error) { return fail(error); }
}

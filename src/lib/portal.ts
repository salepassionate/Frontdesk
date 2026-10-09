import { HttpError } from './api-server';
import { query } from './db';

// Server-only. The client portal shows everything booked, bought or asked
// with the signed-in user's email, across all businesses (APP_SPEC F0–F5).

export type PortalAppointment = {
  id: string; business_id: string; business_name: string; business_phone: string; business_email: string;
  timezone: string; currency: string; industry_id: string; payments_enabled: boolean; service_name: string;
  interest: string; budget: string; notes: string; customer_phone: string; customer_email: string; scheduled_at: string;
  duration_minutes: number; status: string; payment_status: string; payment_method: string; amount_paid: number;
  service_id: string | null; amount_due: number | null;
};

export const APPOINTMENT_SELECT = `
  select a.id, a.business_id, b.name as business_name, b.phone as business_phone, b.email as business_email,
         b.timezone, b.currency, b.industry_id,
         (b.stripe_publishable_key <> '' and b.stripe_secret_key <> '') as payments_enabled,
         a.service_name, a.interest, a.budget, a.notes, a.customer_phone, a.customer_email::text as customer_email,
         a.scheduled_at, a.duration_minutes, a.status, a.payment_status, a.payment_method, a.amount_paid::float as amount_paid,
         a.service_id,
         case when s.price_type in ('fixed', 'starting_at') and s.price > 0 then s.price::float end as amount_due
  from appointments a join businesses b on b.id = a.business_id left join services s on s.id = a.service_id`;

export async function clientAppointments(email: string) {
  return query<PortalAppointment>(`${APPOINTMENT_SELECT} where a.customer_email = $1 order by a.scheduled_at desc`, [email]);
}

/** One of the client's own appointments, or 404. */
export async function ownAppointment(email: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Appointment not found.');
  const [row] = await query<PortalAppointment>(`${APPOINTMENT_SELECT} where a.id = $1 and a.customer_email = $2`, [id, email]);
  if (!row) throw new HttpError(404, 'Appointment not found.');
  return row;
}

/** Businesses the client has dealt with — the choices for a new support ticket. */
export async function clientBusinesses(email: string) {
  return query<{ id: string; name: string }>(
    `select b.id, b.name from businesses b where b.is_active and b.id in (
       select business_id from appointments where customer_email = $1
       union select business_id from item_bookings where client_email = $1
       union select business_id from item_orders where buyer_email = $1
       union select business_id from catalog_inquiries where client_email = $1)
     order by b.name`,
    [email],
  );
}

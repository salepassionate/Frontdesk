import { HttpError, fail, ok, readJson, requireBusinessId, requireUser, toAppointment } from '@/lib/api-server';
import { query } from '@/lib/db';
import { appointmentSchema } from '@/validations';

// Opening hours, overlaps, duration and future-only rules are enforced by the
// database trigger and exclusion constraint (db/schema.sql).
export async function POST(request: Request) {
  try {
    const businessId = await requireBusinessId(await requireUser());
    const result = appointmentSchema.safeParse(await readJson(request));
    if (!result.success) throw new HttpError(400, 'Invalid appointment.');
    const appointment = result.data;
    if (!/^[+\d][\d\s().-]{5,39}$/.test(appointment.customer_phone)) throw new HttpError(400, 'Enter a valid customer phone number.');
    const [row] = await query(
      `insert into appointments (id, business_id, service_id, customer_name, customer_phone, starts_at, ends_at, notes, source)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'dashboard') returning *`,
      [appointment.id, businessId, appointment.service_id, appointment.customer_name, appointment.customer_phone,
        appointment.starts_at, appointment.ends_at, appointment.notes],
    );
    return ok({ appointment: toAppointment(row) }, 201);
  } catch (error) { return fail(error); }
}

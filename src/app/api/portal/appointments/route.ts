import { fail, ok, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { clientAppointments } from '@/lib/portal';

// My Appointments (APP_SPEC F2): every appointment booked with this email.
export async function GET() {
  try {
    const user = await requireUser();
    const [owner] = await query('select 1 from businesses where owner_id = $1', [user.id]);
    return ok({ appointments: await clientAppointments(user.email), email: user.email, ownsBusiness: Boolean(owner) });
  } catch (error) { return fail(error); }
}

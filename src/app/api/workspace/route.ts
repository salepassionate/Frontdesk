import { businessColumns, fail, ok, requireUser, toAppointment, toBusiness, toService } from '@/lib/api-server';
import { query } from '@/lib/db';

// The signed-in owner's business with its services and appointments, or
// { workspace: null } when they have not created a business yet.
export async function GET() {
  try {
    const user = await requireUser();
    const [business] = await query(`select ${businessColumns} from businesses where owner_id = $1`, [user.id]);
    if (!business) return ok({ workspace: null });
    const services = await query('select * from services where business_id = $1 order by name', [business.id]);
    const appointments = await query('select * from appointments where business_id = $1 order by starts_at', [business.id]);
    return ok({
      workspace: {
        business: toBusiness(business),
        services: services.map(toService),
        appointments: appointments.map(toAppointment),
      },
    });
  } catch (error) { return fail(error); }
}

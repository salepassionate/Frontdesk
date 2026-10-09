import { HttpError, fail, ok, readJson, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { clientBusinesses } from '@/lib/portal';
import { TICKET_SELECT } from '@/lib/support';

// Portal Support (APP_SPEC F5): the client's tickets, and the businesses they
// can open one with (the video doesn't show this choice — our design).
export async function GET() {
  try {
    const user = await requireUser();
    const [tickets, businesses] = await Promise.all([
      query(`${TICKET_SELECT} where t.client_user_id = $1 order by t.updated_at desc`, [user.id]),
      clientBusinesses(user.email),
    ]);
    return ok({ tickets, businesses });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await readJson(request);
    const subject = String(body.subject ?? '').trim().slice(0, 160);
    if (subject.length < 3) throw new HttpError(400, 'Describe your issue briefly.');
    const allowed = await clientBusinesses(user.email);
    const business = allowed.find(entry => entry.id === body.businessId) ?? (allowed.length === 1 ? allowed[0] : undefined);
    if (!business) throw new HttpError(400, allowed.length ? 'Choose the business you need help from.' : 'Book or contact a business first, then you can ask it for help here.');
    const [ticket] = await query<{ id: string }>(
      `insert into support_tickets (business_id, client_user_id, client_name, client_email, subject)
       values ($1, $2, $3, $4, $5) returning id`,
      [business.id, user.id, user.full_name, user.email, subject],
    );
    await query(
      `insert into notifications (business_id, type, title, description, link) values ($1, 'support', 'New Support Request', $2, '/dashboard/support')`,
      [business.id, `${user.full_name || user.email}: ${subject}`],
    );
    return ok({ id: ticket.id }, 201);
  } catch (error) { return fail(error); }
}

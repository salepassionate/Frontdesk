import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { TICKET_SELECT, TICKET_STATUSES, addMessage, messagesFor, type Ticket } from '@/lib/support';

type Params = { params: Promise<{ id: string }> };

async function businessTicket(businessId: string, id: string) {
  const [ticket] = await query<Ticket>(`${TICKET_SELECT} where t.id = $1 and t.business_id = $2`, [id, businessId]);
  if (!ticket) throw new HttpError(404, 'Ticket not found.');
  return ticket;
}

// Thread, staff reply (emails the client), and Open/In Progress/Resolved/Closed.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const ticket = await businessTicket(business.id, id);
    return ok({ ticket, messages: await messagesFor(id) });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const ticket = await businessTicket(business.id, id);
    return ok({ message: await addMessage(ticket, 'staff', await readJson(request)) }, 201);
  } catch (error) { return fail(error); }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    await businessTicket(business.id, id);
    const { status } = await readJson(request);
    if (!(TICKET_STATUSES as readonly string[]).includes(status)) throw new HttpError(400, 'Unknown status.');
    await query('update support_tickets set status = $1, updated_at = now() where id = $2', [status, id]);
    return ok({ status });
  } catch (error) { return fail(error); }
}

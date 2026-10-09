import { HttpError, fail, ok, readJson, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { TICKET_SELECT, addMessage, messagesFor, type Ticket } from '@/lib/support';

type Params = { params: Promise<{ id: string }> };

async function ownTicket(userId: string, id: string) {
  const [ticket] = await query<Ticket>(`${TICKET_SELECT} where t.id = $1 and t.client_user_id = $2`, [id, userId]);
  if (!ticket) throw new HttpError(404, 'Ticket not found.');
  return ticket;
}

// One ticket's thread (portal side) and sending a message.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const ticket = await ownTicket(user.id, id);
    return ok({ ticket, messages: await messagesFor(id) });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const ticket = await ownTicket(user.id, id);
    return ok({ message: await addMessage(ticket, 'client', await readJson(request)) }, 201);
  } catch (error) { return fail(error); }
}

import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { updateCustomRequest } from '@/lib/custom-requests';

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f-]{36}$/i;

/** Quote: { quote_price, team_note } (the buyer is told on Telegram), or { status: 'accepted' | 'declined' | 'done' }. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!UUID.test(id)) throw new HttpError(404, 'Request not found.');
    return ok(await updateCustomRequest(business.id, id, await readJson(request)));
  } catch (error) { return fail(error); }
}

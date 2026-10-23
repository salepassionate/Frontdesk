import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { cancelCampaign } from '@/lib/campaigns';

type Params = { params: Promise<{ id: string }> };

/** Stops a scheduled campaign before the Telegram worker picks it up. */
export async function POST(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'Campaign not found.');
    return ok({ campaign: await cancelCampaign(business.id, id) });
  } catch (error) { return fail(error); }
}

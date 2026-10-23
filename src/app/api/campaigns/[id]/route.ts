import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { deleteCampaign, findCampaign, updateCampaign } from '@/lib/campaigns';

type Params = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f-]{36}$/i;

async function campaignId(params: Params['params']) {
  const { id } = await params;
  if (!UUID.test(id)) throw new HttpError(404, 'Campaign not found.');
  return id;
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const id = await campaignId(params);
    const business = await requireBusiness(await requireUser());
    return ok({ campaign: await findCampaign(business.id, id) });
  } catch (error) { return fail(error); }
}

/** Edit a draft or scheduled campaign; the body also says draft / scheduled (see POST /api/campaigns). */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const id = await campaignId(params);
    const business = await requireBusiness(await requireUser());
    return ok({ campaign: await updateCampaign(business.id, id, await readJson(request)) });
  } catch (error) { return fail(error); }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const id = await campaignId(params);
    const business = await requireBusiness(await requireUser());
    await deleteCampaign(business.id, id);
    return ok({ deleted: true });
  } catch (error) { return fail(error); }
}

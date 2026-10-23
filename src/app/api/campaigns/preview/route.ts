import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { previewAudience } from '@/lib/campaigns';

/** "Will reach N people": { audience, item_ids } → { count }. Nothing is stored. */
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    return ok({ count: await previewAudience(business.id, await readJson(request)) });
  } catch (error) { return fail(error); }
}

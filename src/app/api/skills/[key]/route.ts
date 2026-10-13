import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { saveSkill } from '@/lib/skills';

type Params = { params: Promise<{ key: string }> };

// Turn a menu skill on/off and save the business's details for it.
export async function PUT(request: Request, { params }: Params) {
  try {
    const { key } = await params;
    const business = await requireBusiness(await requireUser());
    await saveSkill(business.id, business.industry_id, key, await readJson(request));
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

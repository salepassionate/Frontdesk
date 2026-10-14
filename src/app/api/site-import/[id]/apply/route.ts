import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { applySiteImport, type Selection } from '@/lib/site-import/apply';

type Params = { params: Promise<{ id: string }> };

// Save what the owner kept from a reviewed website draft.
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    const selection = (await readJson(request)) as Selection;
    return ok({ imported: await applySiteImport(business.id, id, selection) });
  } catch (error) { return fail(error); }
}

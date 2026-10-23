import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { addNote, customerWithEvents } from '@/lib/pipeline';

type Params = { params: Promise<{ id: string }> };

// A note from the sales team on the buyer's timeline.
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await addNote(business.id, id, String((await readJson(request)).note ?? ''));
    return ok({ ...(await customerWithEvents(business.id, id)), timezone: business.timezone }, 201);
  } catch (error) { return fail(error); }
}

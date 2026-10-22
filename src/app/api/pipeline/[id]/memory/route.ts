import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { customerWithEvents, forgetMemory } from '@/lib/pipeline';

type Params = { params: Promise<{ id: string }> };

// Pipeline card › "What the AI remembers" › Forget.
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    await forgetMemory(business.id, id);
    return ok({ ...(await customerWithEvents(business.id, id)), timezone: business.timezone });
  } catch (error) { return fail(error); }
}

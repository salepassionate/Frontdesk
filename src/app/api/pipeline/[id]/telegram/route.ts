import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { customerWithEvents } from '@/lib/pipeline';
import { messageCustomer } from '@/lib/telegram';

type Params = { params: Promise<{ id: string }> };

// The sales team messages a buyer on Telegram from their Pipeline card.
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser());
    await messageCustomer(business.id, id, String((await readJson(request)).text ?? ''));
    return ok({ ...(await customerWithEvents(business.id, id)), timezone: business.timezone }, 201);
  } catch (error) { return fail(error); }
}

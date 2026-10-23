import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { chatParam, chatThread } from '@/lib/inbox';

type Params = { params: Promise<{ chatId: string }> };

// One chat: who it is, the last 200 messages; opening it marks it read.
export async function GET(_request: Request, { params }: Params) {
  try {
    const chatId = chatParam((await params).chatId);
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    return ok(await chatThread(business.id, chatId));
  } catch (error) { return fail(error); }
}

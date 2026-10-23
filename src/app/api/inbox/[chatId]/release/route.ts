import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { chatParam, findChat, release } from '@/lib/inbox';

type Params = { params: Promise<{ chatId: string }> };

// "Hand back to AI".
export async function POST(_request: Request, { params }: Params) {
  try {
    const chatId = chatParam((await params).chatId);
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    await release(business.id, chatId);
    return ok({ chat: await findChat(business.id, chatId) });
  } catch (error) { return fail(error); }
}

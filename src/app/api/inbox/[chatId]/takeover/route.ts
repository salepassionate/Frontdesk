import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { chatParam, findChat, takeOver } from '@/lib/inbox';

type Params = { params: Promise<{ chatId: string }> };

// "Take over": the AI stops answering this chat until handed back or takeover_hours pass.
export async function POST(_request: Request, { params }: Params) {
  try {
    const chatId = chatParam((await params).chatId);
    const user = await requireUser();
    const business = await requireBusiness(user, { roles: SALES_ROLES });
    await takeOver(business.id, chatId, user.id);
    return ok({ chat: await findChat(business.id, chatId) });
  } catch (error) { return fail(error); }
}

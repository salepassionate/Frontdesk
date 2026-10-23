import { HttpError, fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { chatParam, chatThread, findChat } from '@/lib/inbox';
import { messageChat } from '@/lib/telegram';

type Params = { params: Promise<{ chatId: string }> };

// A team reply from the Inbox, sent by the shop's bot. Sending takes the chat over.
export async function POST(request: Request, { params }: Params) {
  try {
    const chatId = chatParam((await params).chatId);
    const user = await requireUser();
    const business = await requireBusiness(user, { roles: SALES_ROLES });
    const text = String((await readJson(request)).text ?? '').trim();
    if (!text) throw new HttpError(400, 'Write a message.');
    if (text.length > 4000) throw new HttpError(400, 'Keep the message to 4000 characters or fewer.');
    await findChat(business.id, chatId);
    await messageChat(business.id, chatId, text, user.id);
    return ok(await chatThread(business.id, chatId), 201);
  } catch (error) { return fail(error); }
}

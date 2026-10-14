import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { connectBot, disconnectBot } from '@/lib/telegram';

// Settings > Telegram: connect the business's own bot (token from @BotFather).
export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const username = await connectBot(business.id, String((await readJson(request)).token ?? ''));
    return ok({ username });
  } catch (error) { return fail(error); }
}

export async function DELETE() {
  try {
    const business = await requireBusiness(await requireUser());
    await disconnectBot(business.id);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

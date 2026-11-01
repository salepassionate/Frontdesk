import { fail, ok, readJson, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { connectBot, disconnectBot, getTelegramStatus } from '@/lib/telegram';

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok(await getTelegramStatus(business.id));
  } catch (error) {
    return fail(error);
  }
}

// Settings > Telegram: connect the business's own bot (token from @BotFather).
export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const username = await connectBot(business.id, String((await readJson(request)).token ?? ''));
    return ok({ username });
  } catch (error) { return fail(error); }
}

export async function DELETE() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    await disconnectBot(business.id);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

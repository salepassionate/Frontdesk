import { HttpError, fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { query } from '@/lib/db';
import { linkCode, teamMember } from '@/lib/team';

type Params = { params: Promise<{ id: string }> };

// "Get Telegram link code": the member sends "/staff <code>" to the shop's bot from
// their own Telegram; the worker links that chat for alerts and replies.
export async function POST(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    await teamMember(business.id, id);
    const [bot] = await query<{ username: string }>(
      `select telegram_bot_username as username from businesses where id = $1 and telegram_bot_token <> ''`, [business.id],
    );
    if (!bot) throw new HttpError(400, 'Connect your Telegram bot in Settings first.');
    const code = linkCode();
    await query('update business_members set telegram_link_code = $2 where id = $1', [id, code]);
    return ok({ code, bot: bot.username });
  } catch (error) { return fail(error); }
}

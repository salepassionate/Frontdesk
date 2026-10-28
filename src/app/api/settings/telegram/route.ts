import { fail, ok, readJson, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { connectBot, disconnectBot } from '@/lib/telegram';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [biz] = await query<{ telegram_bot_username: string; telegram_bot_token: string }>(
      'select telegram_bot_username, telegram_bot_token from businesses where id = $1',
      [business.id],
    );

    const isConnected = Boolean(biz?.telegram_bot_token);
    const botUsername = biz?.telegram_bot_username || '';

    const [stats] = await query<{
      total_chats: string;
      today_messages: string;
      booked_appointments: string;
      paused_chats: string;
    }>(
      `select
         (select count(*) from telegram_chats where business_id = $1) as total_chats,
         (select count(*) from telegram_messages where business_id = $1 and at >= current_date) as today_messages,
         (select count(*) from appointments where business_id = $1 and source = 'telegram') as booked_appointments,
         (select count(*) from telegram_chats where business_id = $1 and ai_paused_until > now()) as paused_chats`,
      [business.id],
    );

    return ok({
      isConnected,
      botUsername,
      stats: {
        totalChats: Number(stats?.total_chats ?? 0),
        todayMessages: Number(stats?.today_messages ?? 0),
        bookedAppointments: Number(stats?.booked_appointments ?? 0),
        pausedChats: Number(stats?.paused_chats ?? 0),
      },
    });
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

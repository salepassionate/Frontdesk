import { fail, ok, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { query } from '@/lib/db';
import { listChats } from '@/lib/inbox';

// Inbox (db/staff.sql): the business's Telegram chats, newest first.
export async function GET() {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user, { roles: SALES_ROLES });
    const [settings] = await query<{ takeover_hours: number; bot: string }>(
      'select takeover_hours, telegram_bot_username as bot from businesses where id = $1', [business.id],
    );
    return ok({ chats: await listChats(business.id), ...settings, me: user.id, timezone: business.timezone });
  } catch (error) { return fail(error); }
}

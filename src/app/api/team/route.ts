import { fail, ok, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { query } from '@/lib/db';
import { MAX_MEMBERS, listTeam } from '@/lib/team';

// Team page (db/staff.sql): the owner, staff members and pending invitations.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const [bot] = await query<{ username: string }>('select telegram_bot_username as username from businesses where id = $1', [business.id]);
    return ok({ ...(await listTeam(business.id)), bot: bot?.username ?? '', max: MAX_MEMBERS });
  } catch (error) { return fail(error); }
}

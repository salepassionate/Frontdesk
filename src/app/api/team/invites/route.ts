import { fail, ok, readJson, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { inviteStaff } from '@/lib/team';

// "Invite": adds an existing account at once, otherwise emails a join link.
// The link is also returned once so the owner can share it on Telegram.
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user, { roles: OWNER_ONLY });
    return ok(await inviteStaff(business, user, await readJson(request)), 201);
  } catch (error) { return fail(error); }
}

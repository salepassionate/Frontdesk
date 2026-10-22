import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';

// Setup wizard "Open dashboard" and "Skip for now": hides the Overview's
// "Finish setting up your shop" card.
export async function POST() {
  try {
    const business = await requireBusiness(await requireUser());
    await transaction(client => client.query(
      'update businesses set setup_completed_at = now(), updated_at = now() where id = $1 and setup_completed_at is null', [business.id],
    ));
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

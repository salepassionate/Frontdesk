import { HttpError, fail, findBusiness, ok, requireUser } from '@/lib/api-server';
import { createBusiness } from '@/lib/business';
import { transaction } from '@/lib/db';

// "Activate Now" (APP_SPEC F2, Flow 9): a client gets their own free business
// (name = their full name, industry Other) and opens the dashboard setup.
export async function POST() {
  try {
    const user = await requireUser();
    if (await findBusiness(user.id)) throw new HttpError(409, 'You already have a business dashboard.');
    await transaction(client => createBusiness(client, user.id, user.full_name || user.email.split('@')[0], 'other', user.email));
    return ok({ ok: true }, 201);
  } catch (error) { return fail(error); }
}

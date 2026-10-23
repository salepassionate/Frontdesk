import { HttpError, fail, ok, readJson, requireBusiness, requireUser, OWNER_ONLY } from '@/lib/api-server';
import { encryptSecret } from '@/lib/crypto';
import { query } from '@/lib/db';

// The business's own Chapa account for client payments (deposits, appointments,
// orders). Separate from the platform's key in server env vars.
export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser(), { roles: OWNER_ONLY });
    const secret = String((await readJson(request)).secretKey ?? '').trim();
    if (!/^CHASECK(_TEST)?-[A-Za-z0-9]+$/.test(secret)) throw new HttpError(400, 'Secret key must start with CHASECK_TEST- or CHASECK-.');
    await query('update businesses set chapa_secret_key = $2, updated_at = now() where id = $1', [business.id, encryptSecret(secret)]);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { encryptSecret } from '@/lib/crypto';
import { query } from '@/lib/db';

// The business's own Stripe account for client payments (deposits, appointments,
// orders). Separate from the platform's subscription keys in server env vars.
export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { publishableKey, secretKey } = await readJson(request);
    const publishable = String(publishableKey ?? '').trim();
    const secret = String(secretKey ?? '').trim();
    if (!/^pk_(test|live)_[A-Za-z0-9]+$/.test(publishable)) throw new HttpError(400, 'Publishable key must start with pk_test_ or pk_live_.');
    if (secret && !/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(secret)) throw new HttpError(400, 'Secret key must start with sk_test_ or sk_live_.');
    const [current] = await query<{ stripe_secret_key: string }>('select stripe_secret_key from businesses where id = $1', [business.id]);
    if (!secret && !current.stripe_secret_key) throw new HttpError(400, 'Enter your secret key.');
    await query(
      `update businesses set stripe_publishable_key = $2, stripe_secret_key = coalesce(nullif($3, ''), stripe_secret_key), updated_at = now()
       where id = $1`,
      [business.id, publishable, encryptSecret(secret)],
    );
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

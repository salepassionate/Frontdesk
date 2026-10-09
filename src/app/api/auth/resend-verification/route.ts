import { fail, ok, readJson } from '@/lib/api-server';
import { query } from '@/lib/db';
import { needsVerification, sendVerificationEmail } from '@/lib/verification';

// "Resend the link". Always answers the same way so it can't be used to
// find out which emails have accounts.
export async function POST(request: Request) {
  try {
    const email = String((await readJson(request)).email ?? '').trim();
    const [user] = await query<{ id: string }>('select id from users where email = $1', [email]);
    if (user && await needsVerification(user.id)) await sendVerificationEmail(user.id);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

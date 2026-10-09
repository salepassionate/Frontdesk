import { startSession, verifyPassword } from '@/lib/auth';
import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { query } from '@/lib/db';
import { needsVerification } from '@/lib/verification';

export async function POST(request: Request) {
  try {
    const { email, password } = await readJson(request);
    const [user] = await query<{ id: string; password_hash: string }>(
      'select id, password_hash from users where email = $1', [String(email ?? '').trim()],
    );
    if (!user || typeof password !== 'string' || !(await verifyPassword(password, user.password_hash))) {
      throw new HttpError(401, 'Incorrect email or password.');
    }
    if (await needsVerification(user.id)) {
      throw new HttpError(403, 'Please confirm your email first — check your inbox for the link.');
    }
    await startSession(user.id);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

import { endSession } from '@/lib/auth';
import { fail, ok } from '@/lib/api-server';

export async function POST() {
  try {
    await endSession();
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

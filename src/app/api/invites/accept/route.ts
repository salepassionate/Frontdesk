import { fail, ok, readJson } from '@/lib/api-server';
import { startSession } from '@/lib/auth';
import { acceptInvite } from '@/lib/team';

// Invitation page /invite/<token>: the person sets their name and password,
// joins the business and is signed in.
export async function POST(request: Request) {
  try {
    const userId = await acceptInvite(await readJson(request));
    await startSession(userId);
    return ok({ ok: true }, 201);
  } catch (error) { return fail(error); }
}

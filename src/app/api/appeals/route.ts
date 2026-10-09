import { HttpError, fail, ok, readJson } from '@/lib/api-server';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { activeBlock } from '@/lib/suspension';
import { isUploadUrl } from '@/lib/uploads';

// The suspended page (APP_SPEC G13): the admin's message, the user's appeals,
// and submitting a new appeal with documents. Only for suspended accounts.
async function requireSuspended() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Please sign in again.');
  if (user.status !== 'suspended') throw new HttpError(400, 'Your account is not suspended.');
  return user;
}

export async function GET() {
  try {
    const user = await requireSuspended();
    const block = await activeBlock(user.id);
    const appeals = await query(
      'select id, message, documents, status, admin_response, reviewed_at, created_at from account_appeals where user_id = $1 order by created_at desc',
      [user.id],
    );
    return ok({ email: user.email, message: block?.user_message ?? '', since: block?.created_at ?? null, appeals });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireSuspended();
    const body = await readJson(request);
    const message = String(body.message ?? '').trim().slice(0, 4000);
    if (message.length < 10) throw new HttpError(400, 'Explain your appeal in a few sentences.');
    const documents = (Array.isArray(body.documents) ? body.documents : [])
      .filter((doc: { url?: unknown }) => typeof doc?.url === 'string' && isUploadUrl(doc.url))
      .slice(0, 5)
      .map((doc: { url: string; name?: unknown; size?: unknown }) => ({ url: doc.url, name: String(doc.name ?? 'document').slice(0, 120), size: Number(doc.size) || null }));
    const [pending] = await query(`select 1 from account_appeals where user_id = $1 and status = 'pending'`, [user.id]);
    if (pending) throw new HttpError(400, 'You already have an appeal waiting for review.');
    await query(
      `insert into account_appeals (user_id, message, documents) values ($1, $2, $3)`,
      [user.id, message, JSON.stringify(documents)],
    );
    return ok({ submitted: true }, 201);
  } catch (error) { return fail(error); }
}

import { currentUser, isAdmin } from '@/lib/auth';
import { fail, findBusiness, ok } from '@/lib/api-server';

// Who is signed in, and which areas they can open.
export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return ok({ user: null });
    const business = await findBusiness(user.id);
    return ok({
      user: { email: user.email, full_name: user.full_name, status: user.status },
      isAdmin: isAdmin(user),
      hasBusiness: Boolean(business),
    });
  } catch (error) { return fail(error); }
}

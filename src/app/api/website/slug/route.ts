import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { slugAvailable } from '@/lib/website-server';

// "✓ Available" check for the SITE URL field.
export async function GET(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const slug = (new URL(request.url).searchParams.get('slug') ?? '').trim().toLowerCase();
    return ok({ slug, available: await slugAvailable(slug, business.id) });
  } catch (error) { return fail(error); }
}

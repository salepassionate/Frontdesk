import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { analytics, parsePeriod } from '@/lib/analytics';

// Analytics page (src/lib/analytics.ts): trends for the last ?days=7|30|90. Owner and managers only.
export async function GET(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const days = parsePeriod(new URL(request.url).searchParams.get('days'));
    return ok(await analytics(business, days));
  } catch (error) { return fail(error); }
}

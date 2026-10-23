import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { parsePeriod, results, resultsHeadline } from '@/lib/results';

// Results page (src/lib/results.ts): what the AI salesperson achieved. Owner and
// managers only. ?days=7|30|90; ?summary=1 returns just the headline numbers (Overview).
export async function GET(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const params = new URL(request.url).searchParams;
    const days = parsePeriod(params.get('days'));
    if (params.get('summary') === '1') {
      return ok({ days, headline: await resultsHeadline(business.id, days, business.timezone, business.currency) });
    }
    return ok(await results(business, days));
  } catch (error) { return fail(error); }
}

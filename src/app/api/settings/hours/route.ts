import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { replaceBusinessHours, type DayHours } from '@/lib/hours';

export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { hours } = await readJson(request) as { hours: DayHours[] };
    await replaceBusinessHours(business.id, hours);
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

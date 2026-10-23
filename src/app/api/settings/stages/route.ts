import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { STAGE_EVENTS, effectiveStages, hasOwnStages, parseStages, replaceStages, resetStages, stageCounts } from '@/lib/stages';

// Settings > Customer stages (db/configurable.sql): the steps a customer goes through.
async function current(businessId: string) {
  const [stages, custom, counts] = await Promise.all([effectiveStages(businessId), hasOwnStages(businessId), stageCounts(businessId)]);
  // Customers in a stage that is not in the set show under the first stage.
  const known = new Set(stages.map(stage => stage.key));
  const orphans = Object.entries(counts).filter(([key]) => !known.has(key)).reduce((sum, [, count]) => sum + count, 0);
  const withCounts = stages.map((stage, index) => ({ ...stage, customers: (counts[stage.key] ?? 0) + (index === 0 ? orphans : 0) }));
  return { stages: withCounts, custom, events: STAGE_EVENTS };
}

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok(await current(business.id));
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    await replaceStages(business.id, parseStages(await readJson(request)));
    return ok(await current(business.id));
  } catch (error) { return fail(error); }
}

export async function DELETE() {
  try {
    const business = await requireBusiness(await requireUser());
    await resetStages(business.id);
    return ok(await current(business.id));
  } catch (error) { return fail(error); }
}

import { fail, ok, readJson, requireBusiness, requireUser, SALES_ROLES } from '@/lib/api-server';
import { campaignKpis, createCampaign, listCampaigns, parseCampaign, parseSchedule } from '@/lib/campaigns';

// Campaigns page (db/campaigns.sql). Salespeople may read the numbers; only the
// owner and managers write or launch campaigns.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser(), { roles: SALES_ROLES });
    const [campaigns, kpis] = await Promise.all([listCampaigns(business.id), campaignKpis(business.id)]);
    return ok({ campaigns, kpis });
  } catch (error) { return fail(error); }
}

/** { name, text_en, text_am, item_ids, audience, status: 'draft' | 'scheduled', scheduled_at? (empty = send now) } */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user);
    const body = await readJson(request);
    const input = await parseCampaign(business.id, body);
    const campaign = await createCampaign(business.id, user.id, input, parseSchedule(body));
    return ok({ campaign }, 201);
  } catch (error) { return fail(error); }
}

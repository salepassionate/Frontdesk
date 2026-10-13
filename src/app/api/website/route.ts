import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { assertOwnAgent } from '@/lib/catalog';
import { query } from '@/lib/db';
import { devFreeCheckout, platformChapaKey } from '@/lib/chapa';
import { getWebsite, parseWebsite, slugAvailable } from '@/lib/website-server';
import { WEBSITE_BUILDER_PRICE } from '@/constants';

// Website Builder (APP_SPEC C18): load and save the business's site.
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const [website, agents] = await Promise.all([
      getWebsite(business),
      query('select id, name, is_active from agents where business_id = $1 order by created_at', [business.id]),
    ]);
    return ok({
      website, agents,
      business: { id: business.id, name: business.name, industry_id: business.industry_id },
      checkout: { mode: platformChapaKey() ? 'chapa' : devFreeCheckout() ? 'dev' : 'none', price: WEBSITE_BUILDER_PRICE },
    });
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const site = parseWebsite(await readJson(request), business.name);
    await assertOwnAgent(business.id, site.agent_id);
    if (!(await slugAvailable(site.slug, business.id))) throw new HttpError(409, 'That site URL is taken — try another.');
    await query(
      `insert into agency_websites (business_id, slug, template, primary_color, secondary_color, font, agent_id, content, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, now())
       on conflict (business_id) do update set slug = excluded.slug, template = excluded.template,
         primary_color = excluded.primary_color, secondary_color = excluded.secondary_color, font = excluded.font,
         agent_id = excluded.agent_id, content = excluded.content, updated_at = now()`,
      [business.id, site.slug, site.template, site.primary_color, site.secondary_color, site.font, site.agent_id, JSON.stringify(site.content)],
    );
    return ok({ saved: true });
  } catch (error) { return fail(error); }
}

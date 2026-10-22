import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';
import { applyShopTemplate } from '@/lib/shop-setup';
import { shopTemplate } from '@/constants/shop-templates';

// Setup wizard step 1: apply a shop-type template. Fills only what the owner
// hasn't written yet (rules in src/lib/shop-setup.ts).
export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const template = shopTemplate((await readJson(request)).template);
    if (!template) throw new HttpError(400, 'Choose a shop type.');
    const applied = await transaction(client => applyShopTemplate(client, business, template));
    return ok({ template: template.key, ...applied });
  } catch (error) { return fail(error); }
}

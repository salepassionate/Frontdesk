import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { checkBrandPatch, cleanBrand } from '@/lib/brand';

async function load(businessId: string) {
  const [row] = await query<{ brand: unknown }>('select brand from businesses where id = $1', [businessId]);
  return cleanBrand(row?.brand);
}

// Shop branding (db/branding.sql). Owner and manager only (the default roles).
export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    return ok({ brand: await load(business.id) });
  } catch (error) { return fail(error); }
}

// Merges the submitted fields into the stored brand. Send only the fields to change; { reset: true } clears the brand.
export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    let next;
    if (body.reset === true) next = {};
    else {
      let patch;
      try { patch = checkBrandPatch(body); } catch (error) { throw new HttpError(400, error instanceof Error ? error.message : 'Invalid branding.'); }
      next = { ...(await load(business.id)), ...patch };
    }
    await query('update businesses set brand = $2::jsonb, updated_at = now() where id = $1', [business.id, JSON.stringify(next)]);
    return ok({ brand: cleanBrand(next) });
  } catch (error) { return fail(error); }
}

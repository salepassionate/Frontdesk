import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { createService } from '@/lib/services';

const COLUMNS = 'id, name, description, category, duration_minutes, price_type, price::float as price, price_max::float as price_max, is_active, template_key, sort_order, images';

export async function GET() {
  try {
    const business = await requireBusiness(await requireUser());
    const services = await query(`select ${COLUMNS} from services where business_id = $1 order by sort_order, created_at`, [business.id]);
    return ok({ services });
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const service = await createService(business.id, await readJson(request));
    return ok({ service }, 201);
  } catch (error) { return fail(error); }
}

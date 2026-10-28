import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { parseService } from '@/lib/validators';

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
    const service = parseService(await readJson(request));
    const [row] = await query(
      `insert into services (business_id, name, description, category, duration_minutes, price_type, price, price_max, is_active, images, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, (select coalesce(max(sort_order), 0) + 1 from services where business_id = $1))
       returning ${COLUMNS}`,
      [business.id, service.name, service.description, service.category, service.duration_minutes, service.price_type,
        service.price, service.price_max, service.is_active, service.images],
    );
    return ok({ service: row }, 201);
  } catch (error) { return fail(error); }
}

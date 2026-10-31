import { HttpError } from './api-server';
import { query } from './db';
import { parseService, type ServiceInput } from './validators';

// Server-only helpers for the services API, shared by the human-facing routes
// (src/app/api/services/*) and the internal agent routes (src/app/api/internal/agent/services/*).

const COLUMNS = `id, name, description, category, duration_minutes, price_type,
  price::float as price, price_max::float as price_max, is_active, template_key, sort_order, images`;

export async function createService(businessId: string, body: Record<string, unknown>) {
  const service = parseService(body);
  const [row] = await query(
    `insert into services (business_id, name, description, category, duration_minutes, price_type, price, price_max, is_active, images, sort_order)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, (select coalesce(max(sort_order), 0) + 1 from services where business_id = $1))
     returning ${COLUMNS}`,
    [businessId, service.name, service.description, service.category, service.duration_minutes, service.price_type,
      service.price, service.price_max, service.is_active, service.images],
  );
  return row;
}

/**
 * Full-replace update (same semantics as PUT /api/services/[id]), but `patch` only needs to carry
 * the fields actually changing — it's merged onto the current row before validation, so a caller
 * that only wants to bump the price doesn't have to resend name/duration/etc.
 */
export async function updateService(businessId: string, id: string, patch: Partial<ServiceInput>) {
  const [current] = await query<ServiceInput>(`select ${COLUMNS} from services where id = $1 and business_id = $2`, [id, businessId]);
  if (!current) throw new HttpError(404, 'Service not found.');
  const service = parseService({ ...current, ...patch });
  const [row] = await query(
    `update services set name = $3, description = $4, category = $5, duration_minutes = $6, price_type = $7,
       price = $8, price_max = $9, is_active = $10, images = $11
     where id = $1 and business_id = $2 returning ${COLUMNS}`,
    [id, businessId, service.name, service.description, service.category, service.duration_minutes,
      service.price_type, service.price, service.price_max, service.is_active, service.images],
  );
  return row;
}

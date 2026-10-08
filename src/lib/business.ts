import type { PoolClient } from 'pg';
import { INDUSTRIES } from '@/constants';
import { slugify } from './utils';

// Server-only: creating a tenant business with its defaults.

async function uniqueSlug(client: PoolClient, name: string) {
  const base = slugify(name);
  const taken = await client.query<{ slug: string }>(
    'select slug from businesses where slug = $1 or slug like $2', [base, `${base}-%`],
  );
  const used = new Set(taken.rows.map(row => row.slug));
  if (!used.has(base)) return base;
  for (;;) {
    const candidate = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (!used.has(candidate)) return candidate;
  }
}

/** Creates the owner's business plus default weekly hours (Sunday closed, 09:00–17:00). */
export async function createBusiness(client: PoolClient, ownerId: string, name: string, industryId = 'other', email = '') {
  const industry = INDUSTRIES.some(entry => entry.id === industryId) ? industryId : 'other';
  const slug = await uniqueSlug(client, name);
  const { rows } = await client.query<{ id: string }>(
    `insert into businesses (owner_id, name, slug, industry_id, email) values ($1, $2, $3, $4, $5) returning id`,
    [ownerId, name.trim(), slug, industry, email],
  );
  const businessId = rows[0].id;
  await client.query(
    `insert into business_hours (business_id, day_of_week, is_open, open_time, close_time)
     select $1, day, day <> 0, '09:00', '17:00' from generate_series(0, 6) as day`,
    [businessId],
  );
  return businessId;
}

import type { PoolClient } from 'pg';
import { INDUSTRIES, type IndustryId } from '@/constants';
import { seedBusinessOnboarding } from './onboarding';
import { DEFAULT_CURRENCY, DEFAULT_CURRENCY_NAMES, DEFAULT_LANGUAGES, DEFAULT_TIMEZONE } from './defaults';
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

function validTimezone(zone: string) {
  if (!zone) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; } catch { return false; }
}

/**
 * Creates the owner's business plus the video's default weekly hours, open 7 days:
 * Sun 08:00–17:00, Mon–Fri 09:00–18:00, Sat 10:00–16:00 (APP_SPEC C22).
 */
export async function createBusiness(client: PoolClient, ownerId: string, name: string, industryId = 'other', email = '', timezone = '') {
  const industry = INDUSTRIES.some(entry => entry.id === industryId) ? industryId : 'other';
  const slug = await uniqueSlug(client, name);
  const zone = validTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  const { rows } = await client.query<{ id: string }>(
    `insert into businesses (owner_id, name, slug, industry_id, email, timezone, currency, languages, chat_language, owner_language, currency_names)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $10) returning id`,
    [ownerId, name.trim(), slug, industry, email, zone, DEFAULT_CURRENCY, DEFAULT_LANGUAGES, DEFAULT_LANGUAGES[0], JSON.stringify(DEFAULT_CURRENCY_NAMES[DEFAULT_CURRENCY] ?? {})],
  );
  const businessId = rows[0].id;
  await client.query(
    `insert into business_hours (business_id, day_of_week, is_open, open_time, close_time)
     select $1, day, true,
       case day when 0 then time '08:00' when 6 then time '10:00' else time '09:00' end,
       case day when 0 then time '17:00' when 6 then time '16:00' else time '18:00' end
     from generate_series(0, 6) as day`,
    [businessId],
  );
  // Auto-seed industry starter kit (AI agent, services, FAQs, widget, modules)
  await seedBusinessOnboarding(client, businessId, name.trim(), industry as IndustryId);

  return businessId;
}

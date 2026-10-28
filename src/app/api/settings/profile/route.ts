import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { CURRENCIES, INDUSTRIES } from '@/constants';

const TEXT_FIELDS = { phone: 40, email: 254, website: 200, address: 200, city: 80, state: 80, zip: 20 } as const;

function validTimezone(zone: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; } catch { return false; }
}

export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const name = String(body.name ?? '').trim();
    if (!name || name.length > 80) throw new HttpError(400, 'Business name is required (max 80 characters).');
    if (!INDUSTRIES.some(entry => entry.id === body.industry_id)) throw new HttpError(400, 'Choose an industry.');
    if (!validTimezone(String(body.timezone))) throw new HttpError(400, 'Choose a valid timezone.');
    if (!CURRENCIES.some(entry => entry.code === body.currency)) throw new HttpError(400, 'Choose a currency.');
    const values = Object.entries(TEXT_FIELDS).map(([field, max]) => {
      const value = String(body[field] ?? '').trim();
      if (value.length > max) throw new HttpError(400, `${field} is too long.`);
      return value;
    });
    if (values[1] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values[1])) throw new HttpError(400, 'Enter a valid email address.');
    await query(
      `update businesses set name = $2, industry_id = $3, timezone = $4, currency = $5,
         phone = $6, email = $7, website = $8, address = $9, city = $10, state = $11, zip = $12, updated_at = now()
       where id = $1`,
      [business.id, name, body.industry_id, body.timezone, body.currency, ...values],
    );
    if ('custom_terms' in body && body.custom_terms && typeof body.custom_terms === 'object') {
      const raw = body.custom_terms as Record<string, unknown>;
      const customTerms: Record<string, string> = {};
      for (const k of ['appointments', 'appointment', 'customers', 'customer'] as const) {
        if (typeof raw[k] === 'string') {
          customTerms[k] = raw[k].trim().slice(0, 40);
        }
      }
      await query(
        'update businesses set custom_terms = $2::jsonb, updated_at = now() where id = $1',
        [business.id, JSON.stringify(customTerms)],
      );
    }
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

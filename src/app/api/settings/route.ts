import { fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

// Everything the Settings page shows (docs/APP_SPEC.md C22).
export async function GET() {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user);
    const [profile] = await query(
      `select name, phone, email, website, industry_id, address, city, state, zip, timezone, currency,
              chapa_secret_key <> '' as chapa_secret_set, telegram_bot_username, custom_terms
       from businesses where id = $1`,
      [business.id],
    );
    const hours = await query(
      `select day_of_week as day, is_open, to_char(open_time, 'HH24:MI') as open, to_char(close_time, 'HH24:MI') as close
       from business_hours where business_id = $1 order by day_of_week`,
      [business.id],
    );
    const [client] = await query('select 1 from client_profiles where user_id = $1', [user.id]);
    return ok({ profile, hours, clientPortalActive: Boolean(client) });
  } catch (error) { return fail(error); }
}

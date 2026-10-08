import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { transaction } from '@/lib/db';

type DayHours = { day: number; is_open: boolean; open: string; close: string };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function PUT(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const { hours } = await readJson(request) as { hours: DayHours[] };
    if (!Array.isArray(hours) || hours.length !== 7) throw new HttpError(400, 'Send hours for all seven days.');
    for (const entry of hours) {
      if (!Number.isInteger(entry.day) || entry.day < 0 || entry.day > 6) throw new HttpError(400, 'Invalid day.');
      if (!TIME.test(entry.open) || !TIME.test(entry.close)) throw new HttpError(400, 'Enter valid opening and closing times.');
      if (entry.is_open && entry.open >= entry.close) throw new HttpError(400, 'Closing time must be after opening time.');
    }
    await transaction(async client => {
      for (const entry of hours) {
        await client.query(
          `insert into business_hours (business_id, day_of_week, is_open, open_time, close_time)
           values ($1, $2, $3, $4, $5)
           on conflict (business_id, day_of_week) do update
             set is_open = excluded.is_open, open_time = excluded.open_time, close_time = excluded.close_time`,
          [business.id, entry.day, Boolean(entry.is_open), entry.open, entry.is_open || entry.open < entry.close ? entry.close : '23:59'],
        );
      }
    });
    return ok({ ok: true });
  } catch (error) { return fail(error); }
}

import { HttpError } from './api-server';
import { query, transaction } from './db';

// Server-only helpers for business hours, shared by src/app/api/settings/hours/route.ts and the
// internal agent route (src/app/api/internal/agent/hours).

export type DayHours = { day: number; is_open: boolean; open: string; close: string };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function validateDayHours(entry: DayHours) {
  if (!Number.isInteger(entry.day) || entry.day < 0 || entry.day > 6) throw new HttpError(400, 'Invalid day.');
  if (!TIME.test(entry.open) || !TIME.test(entry.close)) throw new HttpError(400, 'Enter valid opening and closing times.');
  if (entry.is_open && entry.open >= entry.close) throw new HttpError(400, 'Closing time must be after opening time.');
}

/** Replaces all seven days at once — the shape the dashboard's Hours settings form sends. */
export async function replaceBusinessHours(businessId: string, hours: DayHours[]) {
  if (!Array.isArray(hours) || hours.length !== 7) throw new HttpError(400, 'Send hours for all seven days.');
  hours.forEach(validateDayHours);
  await transaction(async client => {
    for (const entry of hours) {
      await client.query(
        `insert into business_hours (business_id, day_of_week, is_open, open_time, close_time)
         values ($1, $2, $3, $4, $5)
         on conflict (business_id, day_of_week) do update
           set is_open = excluded.is_open, open_time = excluded.open_time, close_time = excluded.close_time`,
        [businessId, entry.day, Boolean(entry.is_open), entry.open, entry.is_open || entry.open < entry.close ? entry.close : '23:59'],
      );
    }
  });
}

/** Jarvis-facing: change just one day, merging with whatever the other six already are. */
export async function updateBusinessHoursDay(businessId: string, patch: DayHours) {
  validateDayHours(patch);
  const current = await query<{ day_of_week: number; is_open: boolean; open_time: string; close_time: string }>(
    `select day_of_week, is_open, open_time, close_time from business_hours where business_id = $1`,
    [businessId],
  );
  const byDay = new Map(current.map(row => [row.day_of_week, { day: row.day_of_week, is_open: row.is_open, open: row.open_time, close: row.close_time }]));
  byDay.set(patch.day, patch);
  const full: DayHours[] = Array.from({ length: 7 }, (_, day) => byDay.get(day) ?? { day, is_open: false, open: '09:00', close: '17:00' });
  await replaceBusinessHours(businessId, full);
}

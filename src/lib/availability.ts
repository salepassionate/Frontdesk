import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { query } from './db';

// Server-only: free 30-minute booking slots for one day in the business's
// time zone (widget "Pick a Time", Agent Studio manual booking). The database
// trigger re-checks hours and overlaps when the booking is actually saved.

export type Slot = { time: string; start: string; end: string };

const STEP_MINUTES = 30;

function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export async function availableSlots(businessId: string, date: string, durationMinutes: number): Promise<Slot[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const [business] = await query<{ timezone: string }>('select timezone from businesses where id = $1', [businessId]);
  if (!business) return [];
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const [hours] = await query<{ is_open: boolean; open: string; close: string }>(
    `select is_open, to_char(open_time, 'HH24:MI') as open, to_char(close_time, 'HH24:MI') as close
     from business_hours where business_id = $1 and day_of_week = $2`,
    [businessId, weekday],
  );
  if (hours && !hours.is_open) return [];
  const open = toMinutes(hours?.open ?? '09:00');
  const close = toMinutes(hours?.close ?? '17:00');
  const dayStart = fromZonedTime(`${date}T00:00:00`, business.timezone);
  const dayEnd = new Date(dayStart.getTime() + 36 * 3600_000);
  const busy = await query<{ scheduled_at: Date; ends_at: Date }>(
    `select scheduled_at, ends_at from appointments
     where business_id = $1 and status <> 'cancelled' and scheduled_at < $3 and ends_at > $2`,
    [businessId, dayStart, dayEnd],
  );
  const now = Date.now();
  const slots: Slot[] = [];
  for (let minute = open; minute + durationMinutes <= close; minute += STEP_MINUTES) {
    const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    const start = fromZonedTime(`${date}T${time}:00`, business.timezone);
    if (formatInTimeZone(start, business.timezone, 'HH:mm') !== time) continue; // DST gap
    const end = new Date(start.getTime() + durationMinutes * 60_000);
    if (start.getTime() <= now) continue;
    if (busy.some(slot => slot.scheduled_at < end && slot.ends_at > start)) continue;
    slots.push({ time, start: start.toISOString(), end: end.toISOString() });
  }
  return slots;
}

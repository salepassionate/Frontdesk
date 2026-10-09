// Date helpers for dashboard screens. Appointment times are shown in the
// business's time zone (Settings), not the browser's.

type Input = Date | string | number;

export function formatInZone(value: Input, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-US', { timeZone, ...options }).format(new Date(value));
}

/** "Mon, Oct 12" */
export const shortDate = (value: Input, timeZone: string) =>
  formatInZone(value, timeZone, { weekday: 'short', month: 'short', day: 'numeric' });

/** "10:45 AM" */
export const shortTime = (value: Input, timeZone: string) =>
  formatInZone(value, timeZone, { hour: 'numeric', minute: '2-digit' });

/** Wall-clock parts of an instant in a time zone. */
function parts(value: Input, timeZone: string) {
  const map = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(value)).map(part => [part.type, part.value]),
  );
  return { year: +map.year, month: +map.month, day: +map.day, hour: +map.hour, minute: +map.minute, second: +map.second };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "2026-10-12" — the calendar day of an instant in the zone. */
export function dayKey(value: Input, timeZone: string) {
  const p = parts(value, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Value for <input type="datetime-local"> showing the instant in the zone. */
export function toLocalInput(value: Input, timeZone: string) {
  const p = parts(value, timeZone);
  return `${dayKey(value, timeZone)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** Inverse of toLocalInput: wall-clock "YYYY-MM-DDTHH:mm" in the zone → instant. */
export function fromLocalInput(local: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  // Offset of the zone at that moment; a second pass settles DST edges.
  let guess = wall;
  for (let pass = 0; pass < 2; pass++) {
    const p = parts(guess, timeZone);
    guess = wall - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - guess);
  }
  return new Date(guess);
}

/** "3 minutes ago", "2 days ago", "just now". */
export function timeAgo(value: Input, now = Date.now()) {
  const seconds = Math.round((now - new Date(value).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const units: [number, string][] = [[60, 'minute'], [3600, 'hour'], [86400, 'day'], [604800, 'week'], [2629800, 'month'], [31557600, 'year']];
  let unit = units[0];
  for (const candidate of units) if (seconds >= candidate[0]) unit = candidate;
  const count = Math.max(1, Math.round(seconds / unit[0]));
  return `${count} ${unit[1]}${count === 1 ? '' : 's'} ago`;
}

/** "2:49" from seconds; "—" when unknown. */
export function formatDuration(seconds: number | null | undefined) {
  if (seconds == null) return '—';
  return `${Math.floor(seconds / 60)}:${pad(Math.round(seconds % 60))}`;
}

// Where a visitor first came from, for the customer journey (client and
// server safe). The browser keeps the first touch in localStorage and sends
// it with calls and forms; the server stores it on the buyer's card through
// the `frontdesk.source` database setting (db/journey.sql).

const KEY = 'fd_src';
const REFERRERS: [RegExp, string][] = [
  [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)t\.me$|(^|\.)telegram\.(org|me)$/, 'telegram'],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, 'youtube'], [/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/, 'whatsapp'],
  [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)linkedin\.com$/, 'linkedin'], [/(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'],
];

/** A safe short source label: "TikTok Ad" → "tiktok-ad". */
export function cleanSource(value: unknown) {
  return String(value ?? '').toLowerCase().trim().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

function fromReferrer(referrer: string, ownHost: string) {
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (!host || host === ownHost) return '';
    return REFERRERS.find(([pattern]) => pattern.test(host))?.[1] ?? 'website';
  } catch { return ''; }
}

/**
 * The visitor's first-touch source: `?src=` or `?utm_source=` on the link
 * (owners put e.g. ?src=tiktok on their bio links), else the site they came
 * from (`ref` = the host page's referrer when inside the embed iframe), else
 * "website". Remembered per browser so later visits keep the first touch.
 */
export function trafficSource(): string {
  if (typeof window === 'undefined') return '';
  let stored = '';
  try { stored = window.localStorage.getItem(KEY) ?? ''; } catch { /* storage blocked */ }
  if (stored) return stored;
  const params = new URLSearchParams(window.location.search);
  const source = cleanSource(params.get('src') ?? params.get('utm_source'))
    || fromReferrer(params.get('ref') ?? document.referrer, window.location.hostname)
    || 'website';
  try { window.localStorage.setItem(KEY, source); } catch { /* storage blocked */ }
  return source;
}

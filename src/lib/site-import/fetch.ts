import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

// Server-only. Fetching URLs that a user typed: only http(s) on public
// addresses, every redirect re-checked, size- and time-limited. This stops
// the import from being used to reach this server's own network (SSRF).
// SITE_IMPORT_ALLOW_PRIVATE=1 (development only) allows local test sites.

export class FetchBlocked extends Error {}

const MAX_REDIRECTS = 5;

function privateIPv4(ip: string) {
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

function privateIP(ip: string) {
  if (isIP(ip) === 4) return privateIPv4(ip);
  const v6 = ip.toLowerCase();
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return privateIPv4(mapped[1]);
  return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe8')
    || v6.startsWith('fe9') || v6.startsWith('fea') || v6.startsWith('feb') || v6.startsWith('ff');
}

const allowPrivate = () => process.env.NODE_ENV !== 'production' && process.env.SITE_IMPORT_ALLOW_PRIVATE === '1';

/** Throws FetchBlocked unless `url` is http(s) on a public host. */
export async function assertPublicUrl(url: URL) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new FetchBlocked('Only http and https websites can be imported.');
  if (url.username || url.password) throw new FetchBlocked('Website addresses with a username or password are not allowed.');
  if (allowPrivate()) return;
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new FetchBlocked('That address is not a public website.');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addresses.length) throw new FetchBlocked(`Could not find the website ${host}.`);
  if (addresses.some(entry => privateIP(entry.address))) throw new FetchBlocked('That address is not a public website.');
}

/**
 * GET a public URL following redirects safely. Returns null for non-2xx
 * answers, wrong content types or bodies over `maxBytes`.
 */
export async function safeGet(input: string | URL, { accept, maxBytes, timeoutMs = 15_000 }: {
  accept: (contentType: string) => boolean; maxBytes: number; timeoutMs?: number;
}): Promise<{ url: URL; contentType: string; body: Buffer } | null> {
  let url = new URL(input);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url);
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'User-Agent': 'FrontdeskSiteImport/1.0 (+business onboarding)', Accept: '*/*' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location) return null;
      url = new URL(location, url);
      continue;
    }
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    if (!response.ok || !accept(contentType)) { await response.body?.cancel(); return null; }
    const declared = Number(response.headers.get('content-length') ?? 0);
    if (declared > maxBytes) { await response.body?.cancel(); return null; }
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = response.body?.getReader();
    if (!reader) return null;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return { url, contentType, body: Buffer.concat(chunks) };
  }
  return null;
}

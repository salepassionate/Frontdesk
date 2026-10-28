import assert from 'node:assert/strict';
import test from 'node:test';
import { initials, slugify, formatPrice } from '../src/lib/utils.ts';
import { INDUSTRIES, PLANS, termsFor, resolveTerms, industry, formatPlanPrice } from '../src/constants/index.ts';

test('slugify makes URL-safe business slugs', () => {
  assert.equal(slugify('Sweet Restaurant!'), 'sweet-restaurant');
  assert.equal(slugify('  Car  Fix  '), 'car-fix');
  assert.equal(slugify('!!!'), 'business');
});

test('initials match the sidebar avatars', () => {
  assert.equal(initials('CarFix'), 'CA');
  assert.equal(initials('Health Care'), 'HC');
  assert.equal(initials(''), '?');
});

test('industry terms relabel the dashboard', () => {
  assert.equal(INDUSTRIES.length, 13);
  assert.equal(termsFor('auto_dealership').appointments, 'Test Drives');
  assert.equal(termsFor('medical').customers, 'Patients');
  assert.equal(termsFor('unknown').customers, 'Clients');
  assert.equal(industry('unknown').id, 'other');
  const custom = resolveTerms('real_estate', { appointments: 'Private Tours', appointment: 'Private Tour' });
  assert.equal(custom.appointments, 'Private Tours');
  assert.equal(custom.appointment, 'Private Tour');
  assert.equal(custom.customers, 'Clients');
});

test('plans keep the video limits, priced in Birr for Chapa', () => {
  assert.deepEqual([PLANS.free.agents, PLANS.free.bookings], [1, 5]);
  assert.deepEqual([PLANS.pro.price, PLANS.pro.agents, PLANS.pro.bookings], [1500, 10, 99]);
  assert.equal(PLANS.business.price, 5000);
  assert.equal(formatPrice(49), '$49.00');
  assert.equal(formatPlanPrice(1500).replace(/\s/g, ' '), 'ETB 1,500');
});

test('service prices are formatted like the video', async () => {
  const { formatServicePrice } = await import('../src/lib/utils.ts');
  assert.equal(formatServicePrice('fixed', 20), '$20.00');
  assert.equal(formatServicePrice('starting_at', 49), 'Starting at $49.00');
  assert.equal(formatServicePrice('call_for_price', 0), 'Call for Price');
  assert.equal(formatServicePrice('range', 50, 90), '$50.00 – $90.00');
});

test('every industry has service, FAQ and agent templates with unique keys', async () => {
  const { SERVICE_TEMPLATES, FAQ_TEMPLATES, agentTemplatesFor } = await import('../src/constants/presets.ts');
  for (const { id } of INDUSTRIES) {
    for (const list of [SERVICE_TEMPLATES[id], FAQ_TEMPLATES[id]]) {
      assert.ok(list.length > 0, `${id} has templates`);
      assert.equal(new Set(list.map(entry => entry.key)).size, list.length, `${id} keys are unique`);
    }
    assert.ok(agentTemplatesFor(id).length > 0, `${id} has agent templates`);
  }
  assert.equal(SERVICE_TEMPLATES.auto_dealership.length, 15);
  assert.equal(SERVICE_TEMPLATES.medical.length, 17);
  assert.equal(FAQ_TEMPLATES.auto_dealership.length, 17);
});

test('business time zone helpers round-trip datetime-local values', async () => {
  const { toLocalInput, fromLocalInput, dayKey, formatDuration, timeAgo } = await import('../src/lib/dates.ts');
  const instant = new Date('2026-10-12T14:45:00Z'); // 10:45 AM in New York (EDT)
  assert.equal(toLocalInput(instant, 'America/New_York'), '2026-10-12T10:45');
  assert.equal(fromLocalInput('2026-10-12T10:45', 'America/New_York').toISOString(), instant.toISOString());
  assert.equal(fromLocalInput('2026-10-12T17:45', 'Africa/Addis_Ababa').toISOString(), instant.toISOString());
  assert.equal(dayKey('2026-10-13T02:00:00Z', 'America/New_York'), '2026-10-12');
  assert.equal(fromLocalInput('bad', 'UTC'), null);
  assert.equal(formatDuration(169), '2:49');
  assert.equal(formatDuration(null), '—');
  assert.equal(timeAgo(Date.now() - 3 * 60_000), '3 minutes ago');
});

test('catalog import parses CSV and flags bad rows', async () => {
  const { parseCsv, rowsFromSheet } = await import('../src/lib/catalog-import.ts');
  const sheet = parseCsv('Title,price,item_type,features\r\n"Oil, synthetic",$1,299,service,"Fast; ""Pro"""\n,5,service,\nTires,abc,boat,\n');
  assert.deepEqual(sheet[1], ['Oil, synthetic', '$1', '299', 'service', 'Fast; "Pro"']);
  const rows = rowsFromSheet(parseCsv('title,price,item_type,features\n"Oil, synthetic","$1,299",service,"Fast; ""Pro"""\n,5,service,\nTires,abc,boat,\n'));
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].issues, []);
  assert.equal(rows[0].values.price, '1299');
  assert.equal(rows[0].values.features, 'Fast; "Pro"');
  assert.deepEqual(rows[1].issues, ['title is required']);
  assert.equal(rows[2].issues.length, 2);
});

test('Excel import keeps sizes, stock and the business\'s attribute columns', async () => {
  const { parseCsv, rowsFromSheet } = await import('../src/lib/catalog-import.ts');
  const sheet = parseCsv('title,price,sizes,stock,family,type\n"Oud",4200,"100 ml:4200; 50 ml:2500","3","Woody & aromatic","Original designer"');
  const rows = rowsFromSheet(sheet, ['family', 'type']);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].issues, []);
  assert.equal(rows[0].values.price, '4200');
  assert.equal(rows[0].values.sizes, '100 ml:4200; 50 ml:2500');
  assert.equal(rows[0].values.stock, '3');
  assert.equal(rows[0].values.family, 'Woody & aromatic');
  assert.equal(rows[0].values.type, 'Original designer');
});

test('email tokens are signed, scoped and expire', async () => {
  process.env.SECRETS_KEY = 'test-secret';
  const { signToken, verifyToken } = await import('../src/lib/crypto.ts');
  const token = signToken('verify-email', 'user-1', 60);
  assert.equal(verifyToken('verify-email', token), 'user-1');
  assert.equal(verifyToken('reset-password', token), null);
  assert.equal(verifyToken('verify-email', token.slice(0, -2) + 'xx'), null);
  assert.equal(verifyToken('verify-email', signToken('verify-email', 'user-1', -1)), null);
  assert.equal(verifyToken('verify-email', 'garbage'), null);
});

test('website map embeds only build Google Maps URLs', async () => {
  const { mapEmbedUrl, withDefaults, SLUG_PATTERN } = await import('../src/lib/website.ts');
  assert.equal(mapEmbedUrl('22.5452, 88.3217'), 'https://www.google.com/maps?q=22.5452,88.3217&output=embed');
  assert.equal(mapEmbedUrl('Bole Rd, Addis Ababa'), 'https://www.google.com/maps?q=Bole%20Rd%2C%20Addis%20Ababa&output=embed');
  assert.ok(mapEmbedUrl('https://evil.example/x').startsWith('https://www.google.com/maps?q='));
  assert.equal(mapEmbedUrl('  '), null);
  const content = withDefaults({ hero: { headline: 'Hi' } }, 'CarFix');
  assert.equal(content.hero.headline, 'Hi');
  assert.equal(content.hero.ctaPrimary, 'Book an Appointment');
  assert.equal(content.title, 'CarFix');
  assert.ok(SLUG_PATTERN.test('health-care') && !SLUG_PATTERN.test('-bad') && !SLUG_PATTERN.test('a'));
});

test('Google OAuth URL generates valid consent parameters', async () => {
  const { getGoogleOAuthUrl } = await import('../src/lib/google-auth-core.ts');
  process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  const url = getGoogleOAuthUrl('state-12345', 'http://127.0.0.1:5196/api/auth/google/callback');
  assert.ok(url.startsWith('https://accounts.google.com/o/oauth2/v2/auth'));
  assert.ok(url.includes('client_id=test-client-id.apps.googleusercontent.com'));
  assert.ok(url.includes('state=state-12345'));
  assert.ok(url.includes('redirect_uri=http%3A%2F%2F127.0.0.1%3A5196%2Fapi%2Fauth%2Fgoogle%2Fcallback'));
  assert.ok(url.includes('scope=openid+email+profile'));
});


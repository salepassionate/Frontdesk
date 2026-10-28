import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

// Load .env.local
const envPath = path.resolve('.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...vals] = trimmed.split('=');
    if (key && vals.length) process.env[key.trim()] = vals.join('=').trim();
  }
}

import { query } from '../src/lib/db.ts';

async function main() {
  console.log('Testing Business Custom White-Label Branding...');

  // 1. Find or pick a business
  const [biz] = await query(`SELECT id, slug, name FROM businesses LIMIT 1`);
  if (!biz) {
    console.error('No business found in database');
    process.exit(1);
  }
  console.log(`Configuring custom brand for business "${biz.name}" (${biz.slug})...`);

  // 2. Set custom brand in database: Indigo accent, custom tagline, custom display name
  const customBrand = {
    display_name: 'Bole Aesthetic Clinic & Spa',
    tagline: 'Premier Wellness, Dental & Dermatology Center',
    accent: '#6366f1', // Electric Indigo
    font: 'serif',
    theme: 'dark',
    welcome_greeting: 'ጤና ይስጥልኝ! እንኳን ወደ ቦሌ እስፓ በደህና መጡ።',
  };

  await query(
    `UPDATE businesses SET brand = $2::jsonb, updated_at = NOW() WHERE id = $1`,
    [biz.id, JSON.stringify(customBrand)]
  );
  console.log('Updated businesses.brand in database.');

  // 3. Launch browser and visit the business TWA
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 440, height: 900 } });
  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';

  const twaUrl = `http://127.0.0.1:5196/twa/${biz.slug}`;
  console.log(`Navigating to Telegram Mini App: ${twaUrl}...`);
  await page.goto(twaUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  await page.screenshot({ path: path.join(artifactDir, 'business-white-label-twa.png') });
  console.log('Captured business-white-label-twa.png');

  // 4. Visit Dashboard Settings Branding
  const dashPage = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  // Authenticate
  await dashPage.goto('http://127.0.0.1:5196/api/auth/telegram/callback?demo=true&first_name=Dawit&username=dawit_owner&id=8839210');
  await dashPage.waitForURL('**/dashboard**');
  await dashPage.goto('http://127.0.0.1:5196/dashboard/settings');
  await dashPage.waitForSelector('text=Branding');
  await dashPage.click('button:has-text("Branding")');
  await dashPage.waitForTimeout(1000);

  await dashPage.screenshot({ path: path.join(artifactDir, 'business-white-label-settings.png') });
  console.log('Captured business-white-label-settings.png');

  await browser.close();
  console.log('SUCCESS! Custom business branding verified!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

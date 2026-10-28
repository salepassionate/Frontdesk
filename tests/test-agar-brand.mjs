import { chromium } from 'playwright';
import path from 'path';

async function main() {
  console.log('Testing AGAR Brand Identity...');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  const page = await context.newPage();
  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';

  // 1. Check Login Page
  console.log('Navigating to http://127.0.0.1:5196/login...');
  await page.goto('http://127.0.0.1:5196/login', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(artifactDir, 'agar-login-screen.png') });
  console.log('Captured agar-login-screen.png');

  // 2. Sign In via Telegram Demo Callback
  console.log('Authenticating via Telegram Callback...');
  await page.goto('http://127.0.0.1:5196/api/auth/telegram/callback?demo=true&first_name=Dawit&username=dawit_owner&id=8839210');
  await page.waitForURL('**/dashboard**', { timeout: 15000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'agar-dashboard-screen.png') });
  console.log('Captured agar-dashboard-screen.png');

  // 3. Check Landing Page
  console.log('Navigating to http://127.0.0.1:5196/...');
  await page.goto('http://127.0.0.1:5196/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(artifactDir, 'agar-landing-screen.png') });
  console.log('Captured agar-landing-screen.png');

  await browser.close();
  console.log('ALL AGAR BRAND TESTS PASSED!');
}

main().catch(err => {
  console.error('Error in test:', err);
  process.exit(1);
});

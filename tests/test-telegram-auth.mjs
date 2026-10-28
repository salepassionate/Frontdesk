import { chromium } from 'playwright';
import path from 'path';

async function main() {
  console.log('Testing Telegram Auth Modal...');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });

  const page = await context.newPage();

  console.log('Navigating to http://127.0.0.1:5196/login...');
  await page.goto('http://127.0.0.1:5196/login', { waitUntil: 'domcontentloaded' });

  await page.waitForSelector('text=Telegram');

  console.log('Clicking Telegram button to open modal...');
  await page.click('button:has-text("Telegram")');
  await page.waitForTimeout(500);

  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';
  await page.screenshot({ path: path.join(artifactDir, 'telegram-login-modal.png') });
  console.log('Captured telegram-login-modal.png');

  // Fill in custom name "Dawit"
  await page.fill('input[placeholder*="Dawit"]', 'Dawit');
  await page.fill('input[placeholder="your_username"]', 'dawit_bole');

  // Submit
  console.log('Authorizing as Dawit...');
  await page.click('button:has-text("Authorize & Open Dashboard")');
  await page.waitForURL('**/dashboard**', { timeout: 15000 });

  await page.screenshot({ path: path.join(artifactDir, 'dashboard-dawit-session.png') });
  console.log('SUCCESS! Captured dashboard-dawit-session.png');

  await browser.close();
}

main().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});

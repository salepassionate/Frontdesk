import { chromium } from 'playwright';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  
  // 1. Sign in as business owner
  await page.goto('http://127.0.0.1:5196/api/auth/telegram/callback?demo=true&first_name=Dawit&username=dawit_owner&id=8839210');
  await page.waitForURL('**/dashboard**');
  
  // 2. Open Settings -> Branding tab
  await page.goto('http://127.0.0.1:5196/dashboard/settings');
  await page.waitForSelector('button:has-text("Branding")');
  await page.click('button:has-text("Branding")');
  
  // Wait for the branding form and preview to load
  await page.waitForSelector('text=White-Label & Brand Identity');
  await page.waitForTimeout(1000);

  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';
  await page.screenshot({ path: path.join(artifactDir, 'business-white-label-settings-loaded.png') });
  console.log('SUCCESS! Captured business-white-label-settings-loaded.png');
  await browser.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

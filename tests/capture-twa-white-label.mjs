import { chromium } from 'playwright';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 440, height: 900 } });
  
  await page.goto('http://127.0.0.1:5196/twa/studio-tester', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('h1', { timeout: 15000 });
  await page.waitForTimeout(500);

  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';
  await page.screenshot({ path: path.join(artifactDir, 'business-white-label-twa-loaded.png') });
  console.log('SUCCESS! Captured business-white-label-twa-loaded.png');
  await browser.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

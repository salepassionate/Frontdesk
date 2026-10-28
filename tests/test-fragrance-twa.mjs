import { chromium } from 'playwright';
import path from 'path';

async function main() {
  console.log('Testing Fragrance Telegram Mini App (Addis Scent House)...');

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 440, height: 900 } });
  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';

  // 1. Visit Fragrance Mini App
  const url = 'http://127.0.0.1:5196/twa/addis-scent-house';
  console.log(`Navigating to ${url}...`);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('h1:has-text("Addis Scent House")', { timeout: 15000 });
  await page.waitForTimeout(500);

  // 2. Click on the first perfume title to open detail modal
  console.log('Opening perfume product detail...');
  await page.click('h3:has-text("Bleu Horizon")');
  await page.waitForSelector('text=Fresh aromatic', { timeout: 5000 });
  await page.waitForTimeout(500);

  // 3. Add to cart & checkout drawer
  console.log('Adding to cart and opening checkout drawer...');
  await page.click('button:has-text("Order Now")');
  await page.waitForSelector('text=Complete Your Order', { timeout: 5000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(artifactDir, 'twa-fragrance-checkout.png') });
  console.log('Captured twa-fragrance-checkout.png');

  await browser.close();
  console.log('ALL FRAGRANCE TWA TESTS COMPLETED SUCCESSFULLY!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

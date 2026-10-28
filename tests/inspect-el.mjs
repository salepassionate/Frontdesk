import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5196/login');
  
  const el = page.locator(':has-text("Telegram")').first();
  console.log('TagName:', await el.evaluate(e => e.tagName));
  console.log('HTML:', await el.evaluate(e => e.outerHTML));
  await browser.close();
}
main();

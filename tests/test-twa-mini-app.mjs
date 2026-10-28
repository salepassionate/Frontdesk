import { chromium } from 'playwright';
import path from 'path';

async function main() {
  console.log('Starting Telegram Mini App Playwright verification...');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS/10.0',
    isMobile: true,
    hasTouch: true,
  });

  // Inject Telegram WebApp mock into window before page loads
  await context.addInitScript(() => {
    window.Telegram = {
      WebApp: {
        ready: () => console.log('Telegram.WebApp.ready() called'),
        expand: () => console.log('Telegram.WebApp.expand() called'),
        close: () => console.log('Telegram.WebApp.close() called'),
        initData: 'user=%7B%22id%22%3A1234567%2C%22first_name%22%3A%22Abebe%22%2C%22username%22%3A%22abebe_bole%22%7D',
        initDataUnsafe: {
          user: {
            id: 1234567,
            first_name: 'Abebe',
            username: 'abebe_bole',
            language_code: 'am',
          },
        },
        themeParams: {
          bg_color: '#080a0f',
          text_color: '#ffffff',
          button_color: '#00d084',
          button_text_color: '#000000',
        },
        HapticFeedback: {
          impactOccurred: (style) => console.log('Haptic impact:', style),
          notificationOccurred: (type) => console.log('Haptic notification:', type),
          selectionChanged: () => {},
        },
      },
    };
  });

  const page = await context.newPage();

  console.log('Navigating to /twa/studio-tester...');
  await page.goto('http://127.0.0.1:5196/twa/studio-tester', { waitUntil: 'networkidle' });

  // 1. Verify Header & Catalog
  await page.waitForSelector('text=Studio Tester');
  console.log('Found business header "Studio Tester"');

  const artifactDir = 'C:/Users/mmcy/.gemini/antigravity-cli/brain/abfe8e20-5d5e-4c75-a51c-44421027f371';

  await page.screenshot({ path: path.join(artifactDir, 'twa-catalog-view.png') });
  console.log('Captured twa-catalog-view.png');

  // 2. Open Product Detail Modal
  const firstItem = page.locator('h3').first();
  if (await firstItem.isVisible()) {
    const title = await firstItem.innerText();
    console.log(`Opening detail for: ${title}`);
    await firstItem.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(artifactDir, 'twa-product-detail.png') });
    console.log('Captured twa-product-detail.png');

    // Close detail modal
    await page.locator('button:has(svg.lucide-x)').click();
    await page.waitForTimeout(300);
  }

  // 3. Navigate to Book Visit Tab
  console.log('Switching to "Book Visit" tab...');
  await page.click('button:has-text("Book Visit")');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(artifactDir, 'twa-booking-view.png') });
  console.log('Captured twa-booking-view.png');

  // 4. Navigate to My Orders / Activity Tab
  console.log('Switching to "My Orders" tab...');
  await page.click('button:has-text("My Orders")');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(artifactDir, 'twa-activity-view.png') });
  console.log('Captured twa-activity-view.png');

  // 5. Switch back to catalog, add item to cart, and checkout
  console.log('Adding item to cart and testing checkout drawer...');
  await page.click('button:has-text("Catalog")');
  await page.waitForTimeout(400);

  // Click the '+' button on first item
  const plusBtn = page.locator('button:has-text("+")').first();
  await plusBtn.click();
  await page.waitForTimeout(300);

  // Click Review Order
  await page.click('button:has-text("Review Order")');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(artifactDir, 'twa-checkout-drawer.png') });
  console.log('Captured twa-checkout-drawer.png');

  // Fill phone and confirm order
  await page.fill('input[placeholder="0911 234 567"]', '0911223344');
  await page.fill('input[placeholder*="landmark"]', 'Near Edna Mall, House 402');

  console.log('Submitting order...');
  await page.click('button:has-text("Confirm Order & Get Payment Details")');
  await page.waitForSelector('text=Order Received!', { timeout: 8000 });
  await page.screenshot({ path: path.join(artifactDir, 'twa-order-success.png') });
  console.log('Captured twa-order-success.png');

  await browser.close();
  console.log('Verification finished successfully!');
}

main().catch(err => {
  console.error('Playwright verification error:', err);
  process.exit(1);
});

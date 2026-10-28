import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

async function testJarvisOwner() {
  console.log('--- Launching Automated Edge Browser Test for Owner Jarvis Full Turn ---');
  await mkdir('verification', { recursive: true });

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

  const context = await browser.newContext({
    permissions: ['microphone'],
    viewport: { width: 1440, height: 900 }
  });

  console.log('1. Authenticating as Business Owner via API...');
  const loginRes = await context.request.post('http://127.0.0.1:5196/api/auth/login', {
    data: {
      email: 'studio.test@example.test',
      password: 'Dev-0b1a0732d33b'
    }
  });

  assert.equal(loginRes.status(), 200, 'Expected 200 OK from login');
  console.log('✓ Successfully authenticated owner session for Studio Tester');

  const page = await context.newPage();
  page.on('console', msg => {
    const text = msg.text();
    if (!text.includes('React DevTools') && !text.includes('Download the React')) {
      console.log('PAGE LOG:', text);
    }
  });
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

  console.log('2. Navigating to http://127.0.0.1:5196/dashboard...');
  await page.goto('http://127.0.0.1:5196/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  console.log('3. Clicking "AI Voice Call" button in Topbar to call Jarvis...');
  const voiceBtn = page.getByRole('button', { name: 'AI Voice Call' });
  await voiceBtn.waitFor({ state: 'visible', timeout: 10000 });
  await voiceBtn.click();

  console.log('4. Checking Owner Jarvis Drawer visibility...');
  const drawerHeading = page.getByRole('heading', { name: 'Owner Jarvis Voice' });
  await drawerHeading.waitFor({ state: 'visible', timeout: 6000 });
  console.log('✓ Owner Jarvis Voice Drawer opened successfully');

  const getTranscriptLines = async () => {
    return await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('.rounded-2xl'));
      return items.map(el => {
        const text = el.innerText.trim();
        const isUser = el.className.includes('bg-ink-750');
        return { role: isUser ? 'user' : 'jarvis', text };
      }).filter(i => i.text.length > 0);
    });
  };

  // Wait for initial greeting
  console.log('5. Waiting for Jarvis greeting (up to 12s)...');
  await page.waitForTimeout(10000);

  const msgInput = page.getByPlaceholder('Type a question or command (Jarvis answers out loud)...');

  // Turn 1: Catalog & Products
  console.log('6. Turn 1: Asking Jarvis about top products...');
  await msgInput.fill('What are my top selling or active products in the catalog?');
  await page.keyboard.press('Enter');

  console.log('Waiting for Jarvis response on products (up to 16s)...');
  for (let i = 0; i < 16; i++) {
    await page.waitForTimeout(1000);
    const lines = await getTranscriptLines();
    const reply = lines.find(l => l.role === 'jarvis' && l.text.toLowerCase().includes('real estate'));
    if (reply) {
      console.log(`✓ Jarvis responded to products at +${i + 1}s: "${reply.text}"`);
      break;
    }
  }

  // Turn 2: Telegram GUI Setup Guidance
  console.log('\n7. Turn 2: Asking Jarvis how to connect Telegram...');
  await msgInput.fill('How do I connect my AI to Telegram?');
  await page.keyboard.press('Enter');

  console.log('Waiting for Jarvis step-by-step guidance on Telegram (up to 20s)...');
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1000);
    const lines = await getTranscriptLines();
    const reply = lines.filter(l => l.role === 'jarvis').pop();
    if (reply && (reply.text.toLowerCase().includes('botfather') || reply.text.toLowerCase().includes('settings') || reply.text.toLowerCase().includes('telegram') || reply.text.toLowerCase().includes('step'))) {
      console.log(`✓ Jarvis guided Telegram at +${i + 1}s: "${reply.text}"`);
      break;
    }
  }

  // Turn 3: Internet Web Search
  console.log('\n8. Turn 3: Asking Jarvis to search the internet for iPhone 16 specs...');
  await msgInput.fill('Can you search the internet about iPhone 16 specifications?');
  await page.keyboard.press('Enter');

  console.log('Waiting for Jarvis web search results (up to 20s)...');
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1000);
    const lines = await getTranscriptLines();
    const reply = lines.filter(l => l.role === 'jarvis').pop();
    if (reply && (reply.text.toLowerCase().includes('iphone') || reply.text.toLowerCase().includes('apple') || reply.text.toLowerCase().includes('search'))) {
      console.log(`✓ Jarvis web search result at +${i + 1}s: "${reply.text}"`);
      break;
    }
  }

  // Extra screenshot after all turns
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'verification/owner-jarvis-conversation.png' });
  console.log('\n✓ Captured full conversation screenshot to verification/owner-jarvis-conversation.png');

  const finalLines = await getTranscriptLines();
  console.log('\n--- Final Transcript History ---');
  for (const line of finalLines) {
    console.log(`[${line.role.toUpperCase()}]: ${line.text}`);
  }

  await browser.close();
  console.log('\n--- Automated Owner Jarvis Test Finished ---');
}

testJarvisOwner().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

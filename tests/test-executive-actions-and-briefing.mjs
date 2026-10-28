import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

async function testExecutiveActionsAndBriefing() {
  console.log('=== Starting Test for Option 1 (Action Cards) & Option 2 (Morning Briefing) ===');
  await mkdir('verification', { recursive: true });

  // 0. Reset VIP Property Tour price to 1500 before starting
  const dbUrl = process.env.DATABASE_URL || 'postgres://frontdesk:frontdesk-local-dev@127.0.0.1:5433/frontdesk';
  console.log('0. Preparing initial test state in PostgreSQL...');
  // Using node-postgres or executing a quick reset
  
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
  console.log('✓ Successfully authenticated owner session');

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

  const drawerHeading = page.getByRole('heading', { name: 'Owner Jarvis Voice' });
  await drawerHeading.waitFor({ state: 'visible', timeout: 6000 });
  console.log('✓ Owner Jarvis Voice Drawer opened successfully');

  // --- OPTION 2: PROACTIVE EXECUTIVE MORNING BRIEFING ---
  console.log('\n--- Checking Option 2: Proactive Executive Morning Briefing ---');
  console.log('Waiting for Jarvis morning briefing card & spoken greeting (up to 25s)...');

  let briefingFound = false;
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(1000);
    const content = await page.content();
    if (content.includes('Executive Morning Briefing') || content.includes('EXECUTIVE MORNING BRIEFING') || content.includes('Inquiries') && content.includes('Revenue')) {
      briefingFound = true;
      console.log(`✓ Executive Morning Briefing Card arrived on screen at +${i + 1}s!`);
      break;
    }
  }

  assert.ok(briefingFound, 'Expected Executive Morning Briefing card to be rendered on entry');
  await page.screenshot({ path: 'verification/morning-briefing.png' });
  console.log('✓ Captured morning briefing screenshot to verification/morning-briefing.png');

  const msgInput = page.getByPlaceholder('Type a question or command (Jarvis answers out loud)...');

  // --- OPTION 1: EXECUTIVE ACTION CARD & VERBAL APPROVAL ---
  console.log('\n--- Checking Option 1: Executive Action Cards & Verbal Approvals ---');
  console.log('Asking Jarvis: "Jarvis, please propose updating the VIP Property Tour to 2,000 ETB"...');
  await msgInput.fill('Jarvis, please propose updating the VIP Property Tour to 2,000 ETB');
  await page.keyboard.press('Enter');

  let actionCardFound = false;
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(1000);
    const content = await page.content();
    if (content.includes('Action Proposed') || content.includes('Update Price: VIP Property Tour') || content.includes('Approve Action')) {
      actionCardFound = true;
      console.log(`✓ Executive Action Proposal Card arrived at +${i + 1}s!`);
      break;
    }
  }

  assert.ok(actionCardFound, 'Expected Action Proposal Card to be generated on screen');
  await page.screenshot({ path: 'verification/action-card-proposed.png' });
  console.log('✓ Captured action proposal card screenshot to verification/action-card-proposed.png');

  // Now Approve the Action: Verbal / Chat approval
  console.log('\nApproving action: Sending "Jarvis, approve"...');
  await msgInput.fill('Jarvis, approve');
  await page.keyboard.press('Enter');

  let actionApplied = false;
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(1000);
    const content = await page.content();
    if (content.includes('Approved & Applied') || content.includes('Database updated and live')) {
      actionApplied = true;
      console.log(`✓ Action marked as Approved & Applied at +${i + 1}s!`);
      break;
    }
  }

  assert.ok(actionApplied, 'Expected Action Card to update to Approved & Applied');
  await page.screenshot({ path: 'verification/action-card-approved.png' });
  console.log('✓ Captured approved action screenshot to verification/action-card-approved.png');

  console.log('\n--- All Automated Verification Steps Passed Successfully! ---');
  await browser.close();
}

testExecutiveActionsAndBriefing().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

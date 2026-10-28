import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

async function testBrowserCall() {
  console.log('--- Launching Automated Edge Browser Test for LiveKit Voice & Response ---');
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

  console.log('1. Authenticating via API request...');
  const loginRes = await context.request.post('http://127.0.0.1:5196/api/auth/login', {
    data: {
      email: 'studio.test@example.test',
      password: 'Dev-0b1a0732d33b'
    }
  });

  assert.equal(loginRes.status(), 200, 'Expected 200 OK from login');
  console.log('✓ Successfully authenticated studio.test@example.test session');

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

  console.log('3. Clicking "AI Voice Call" button in Topbar...');
  const voiceBtn = page.getByRole('button', { name: 'AI Voice Call' });
  await voiceBtn.waitFor({ state: 'visible', timeout: 10000 });
  await voiceBtn.click();

  // Check that the Voice Drawer is visible
  console.log('4. Checking Voice Drawer visibility...');
  const drawerHeading = page.getByRole('heading', { name: 'AI Receptionist Voice' });
  await drawerHeading.waitFor({ state: 'visible', timeout: 5000 });
  console.log('✓ AI Receptionist Voice Drawer opened successfully');

  // Wait for WebRTC connection to establish and initial greeting
  console.log('5. Waiting for LiveKit WebRTC connection and agent greeting (10s)...');
  await page.waitForTimeout(10000);

  // Send a question in the in-call text box
  console.log('6. Typing test message to AI Receptionist: "Hello! What services do you offer?"...');
  const msgInput = page.getByPlaceholder('Type a message (receptionist answers out loud)...');
  await msgInput.fill('Hello! What services do you offer?');
  await page.keyboard.press('Enter');

  // Wait for the agent to process, synthesize speech via Piper TTS, and respond
  console.log('7. Waiting for AI Receptionist response turn (up to 20s)...');
  let answered = false;
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1000);
    const transcripts = await page.evaluate(() => {
      // Look for transcript bubbles in the drawer
      const bubbles = Array.from(document.querySelectorAll('.rounded-2xl, [class*="bg-zinc-800"], [class*="bg-red-"]'));
      return bubbles.map(b => b.innerText.trim()).filter(t => t.length > 5);
    });
    const hasAssistantReply = transcripts.some(t => 
      !t.includes('Hello! What services do you offer?') && 
      (t.toLowerCase().includes('schedule') || t.toLowerCase().includes('property') || t.toLowerCase().includes('service') || t.toLowerCase().includes('help'))
    );
    if (hasAssistantReply) {
      console.log(`✓ Assistant replied at +${i + 1}s! Found:`, transcripts);
      answered = true;
      break;
    }
  }

  // Extra screenshot after reply
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'verification/livekit-conversation-response.png' });
  console.log('✓ Captured screenshot to verification/livekit-conversation-response.png');

  // Evaluate browser DOM for conversation transcript
  const conversationResult = await page.evaluate(() => {
    const bodyText = document.body.innerText;
    const isLive = bodyText.includes('LiveKit WebRTC');
    const audioTags = Array.from(document.querySelectorAll('audio')).length;
    const bubbles = Array.from(document.querySelectorAll('div'))
      .filter(d => d.innerText && (d.innerText.includes('Hello!') || d.innerText.includes('property') || d.innerText.includes('schedule')))
      .map(d => d.innerText.trim());

    return {
      isLive,
      audioTags,
      relevantSnippets: bubbles.slice(0, 5),
    };
  });

  console.log('Conversation Result:', JSON.stringify(conversationResult, null, 2));

  await browser.close();
  console.log('\n--- Automated LiveKit Voice & Response Test Finished ---');
}

testBrowserCall().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

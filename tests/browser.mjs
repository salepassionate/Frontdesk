import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { formatInTimeZone } from 'date-fns-tz';

const baseURL = process.env.PREVIEW_URL ?? 'http://127.0.0.1:5196';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge', headless: true });
const report = { url: baseURL, checks: [], screenshots: [], errors: [] };
await mkdir('verification', { recursive: true });

async function ready(page) {
  await page.goto(`${baseURL}/demo`);
  await expect(page.getByRole('heading', { name: "Today's schedule" })).toBeVisible({ timeout: 60000 });
}
async function navigate(page, name) {
  await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('button', { name, exact: true }).click();
}
async function layout(page, label) {
  const result = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > innerWidth + 1;
    const clipped = [...document.querySelectorAll('button, h1, h2, h3, .person-cell strong')].filter(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.width && bounds.height && element.scrollWidth > element.clientWidth + 2;
    }).map(element => element.textContent.trim());
    return { overflow, clipped };
  });
  assert.equal(result.overflow, false, `${label}: page overflow`);
  assert.deepEqual(result.clipped, [], `${label}: clipped content`);
}
async function booking(page, date, name = 'QA Fictional Customer') {
  await page.getByRole('button', { name: 'New appointment', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Customer name', { exact: true }).fill(name);
  await dialog.getByLabel('Customer phone', { exact: true }).fill('+12025550199');
  await dialog.getByLabel('Date', { exact: true }).fill(date);
  await dialog.getByLabel('Time', { exact: true }).fill('10:00');
  await dialog.getByLabel('Notes', { exact: false }).fill('Fictional automated test record.');
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  return dialog;
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !message.text().includes('favicon')) report.errors.push(message.text()); });
  await ready(page);
  await expect(page.getByText('Not connected', { exact: true })).toBeVisible();
  assert.equal(await page.locator('tbody tr').count(), 4);
  await navigate(page, 'Services');
  await page.getByRole('button', { name: 'Add service', exact: true }).first().click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Service name').fill('QA consultation');
  await dialog.getByLabel('Duration (minutes)').fill('30');
  await dialog.getByLabel('Price (ETB)').fill('150');
  await dialog.getByRole('button', { name: 'Save service' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'QA consultation', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'QA consultation', exact: true })).toBeVisible();
  report.checks.push('Service creation persists across reload');

  await page.getByRole('button', { name: 'Edit QA consultation', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Available for new bookings').uncheck();
  await dialog.getByRole('button', { name: 'Save service' }).click();
  await expect(dialog).not.toBeVisible();
  await navigate(page, 'Appointments');
  await page.getByRole('button', { name: 'New appointment', exact: true }).first().click();
  assert.equal(await page.getByRole('dialog').getByRole('option', { name: 'QA consultation', exact: true }).count(), 0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  report.checks.push('Inactive services excluded; Escape closes modal');

  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 3);
  const date = formatInTimeZone(future, 'Africa/Addis_Ababa', 'yyyy-MM-dd');
  dialog = await booking(page, date);
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Appointment booked.' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search appointments' }).fill('QA Fictional');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.reload();
  await page.getByRole('textbox', { name: 'Search appointments' }).fill('QA Fictional');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  report.checks.push('Appointment confirmed, searchable and persistent');

  dialog = await booking(page, date, 'QA Duplicate');
  await expect(dialog.getByRole('alert')).toHaveText('This time overlaps another appointment.');
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  report.checks.push('Overlapping appointment rejected');

  await page.getByRole('button', { name: "View QA Fictional Customer's appointment", exact: true }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Mark complete' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel appointment', exact: true }).click();
  await dialog.getByRole('button', { name: 'Keep booking' }).click();
  await dialog.getByRole('button', { name: 'Cancel appointment', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('tbody tr')).toContainText('cancelled');
  await page.getByRole('combobox', { name: 'Filter by status' }).selectOption('scheduled');
  await expect(page.getByRole('heading', { name: 'No appointments found' })).toBeVisible();
  report.checks.push('Cancellation requires confirmation; status filter and future completion guard work');

  await navigate(page, 'Business settings');
  await page.getByLabel('Business name', { exact: true }).fill('QA Studio');
  await page.getByLabel('Monday opens', { exact: true }).fill('19:00');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Closing time must be after opening time.' })).toBeVisible();
  await page.getByLabel('Monday opens', { exact: true }).fill('09:00');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Business settings saved.' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Business name', { exact: true })).toHaveValue('QA Studio');
  report.checks.push('Weekly hours validation and business settings persistence');

  await navigate(page, 'Customers');
  await page.getByRole('textbox', { name: 'Search customers' }).fill('QA Fictional');
  await expect(page.locator('.customer-row')).toHaveCount(1);
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  report.checks.push('Customer search and appointment history');

  await page.getByRole('button', { name: 'Reset demo', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset demo', exact: true }).click();
  await navigate(page, 'Services');
  await expect(page.getByRole('heading', { name: 'QA consultation', exact: true })).toHaveCount(0);
  report.checks.push('Demo reset removes only local demo changes');

  await page.evaluate(() => sessionStorage.setItem('frontdesk-demo-v1', '{broken'));
  await page.reload();
  await expect(page.getByText('The local demo could not be loaded. Reset the demo or enable browser storage.')).toBeVisible();
  await page.getByRole('button', { name: 'Reset demo', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Cut & finish', exact: true })).toBeVisible();
  report.checks.push('Corrupted demo storage recovers explicitly');

  await page.goto(`${baseURL}/login`);
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
  await page.goto(`${baseURL}/dashboard`);
  await expect(page).toHaveURL(`${baseURL}/login`);
  await page.goto(`${baseURL}/signup`);
  await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeDisabled();
  report.checks.push('Unconfigured live accounts cannot pretend to sign in; dashboard redirects');
  await context.close();

  for (const [width, height] of [[1440, 1000], [1920, 1080], [768, 1024], [390, 844], [320, 700]]) {
    const viewportContext = await browser.newContext({ viewport: { width, height } });
    const viewportPage = await viewportContext.newPage();
    viewportPage.on('pageerror', error => report.errors.push(error.message));
    await ready(viewportPage);
    if (width <= 800) await expect(viewportPage.getByRole('link', { name: 'Sign in to real workspace' })).toBeVisible();
    await viewportPage.evaluate(async () => {
      await document.fonts.ready;
      const image = new Image();
      image.src = '/images/studio.jpg';
      await image.decode();
      if (!image.naturalWidth) throw new Error('Demo asset is blank');
    });
    await layout(viewportPage, `Overview ${width}`);
    const screenshot = `verification/overview-${width}.png`;
    await viewportPage.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
    report.screenshots.push(screenshot);
    for (const view of ['Appointments', 'Services', 'Customers', 'Business settings']) {
      await navigate(viewportPage, view);
      await layout(viewportPage, `${view} ${width}`);
    }
    await navigate(viewportPage, 'Appointments');
    await viewportPage.getByRole('button', { name: 'New appointment', exact: true }).first().click();
    await expect(viewportPage.getByRole('dialog')).toBeVisible();
    await layout(viewportPage, `Booking dialog ${width}`);
    if (width === 390) await viewportPage.screenshot({ path: 'verification/booking-mobile.png', fullPage: true, animations: 'disabled' });
    await viewportPage.keyboard.press('Escape');
    await expect(viewportPage.getByRole('dialog')).not.toBeVisible();
    report.checks.push(`All five views and booking dialog fit ${width}x${height}; image and fonts load`);
    await viewportContext.close();
  }
  assert.deepEqual(report.errors, [], 'No browser runtime errors');
  console.log(JSON.stringify(report, null, 2));
} finally {
  await writeFile('verification/browser-report.json', JSON.stringify(report, null, 2));
  await browser.close();
}
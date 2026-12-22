import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';

const first = {
  _id: '0123456789abcdef01234567', key: 'travel-id', title: 'Travel documents', exportable: true,
  svg: '<svg viewBox="0 0 10 10"><circle fill="#ff6037" cx="5" cy="5" r="4"/></svg>',
  credit: 'Studio', license: 'Test license',
};
const second = { ...first, _id: 'abcdef0123456789abcdef01', key: 'bag-tracker', title: 'Luggage tracker' };
const pattern = '**/svgs/catalog?*';

async function library(page, records) {
  await page.route(pattern, route => {
    const params = new URL(route.request().url()).searchParams;
    const keys = params.get('keys')?.split(',');
    const ids = params.get('ids')?.split(',');
    const items = records.filter(item => (!keys || keys.includes(item.key)) && (!ids || ids.includes(item._id)));
    return route.fulfill({ json: { items, total: items.length, topics: [] } });
  });
}

test('browse a curated pack and download just the chosen artwork with its credit', async ({ page }) => {
  await library(page, [second, first]);
  await page.goto('/packs');
  await page.getByRole('link', { name: /Travel essentials/ }).click();
  await expect(page).toHaveTitle(/Travel essentials illustrations/);
  await expect(page.locator('.caption').first()).toHaveText(first.title);
  await page.getByLabel('Preview Travel documents').click();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog')).toHaveAccessibleName(second.title);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Clear selection' }).click();
  const download = page.getByText('Download ZIP');
  await expect(download).toBeDisabled();
  await page.getByLabel('Include Travel documents').check();
  await page.getByLabel('Accent hex code').fill('124567');
  const pending = page.waitForEvent('download');
  await download.click();
  const zip = await pending;
  expect(zip.suggestedFilename()).toBe('illubridge-travel.zip');
  const files = unzipSync(await readFile(await zip.path()));
  expect(Object.keys(files)).toEqual(['travel-id.svg', 'credits.txt']);
  expect(strFromU8(files['travel-id.svg'])).toContain('#124567');
  expect(strFromU8(files['credits.txt'])).toContain('Studio — Test license');
});

test('custom links share only selected bookmarks and open independently on a phone', async ({ page, browser }) => {
  await library(page, [first, second]);
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.navigator, 'clipboard', { value: { writeText: async () => { throw new Error(); } } });
  });
  await page.goto('/');
  await page.getByLabel('Save Travel documents').click();
  await page.getByLabel('Save Luggage tracker').click();
  await page.getByRole('link', { name: /Saved 2/ }).click();
  await page.getByRole('link', { name: 'Create pack' }).click();
  await expect(page.getByText('Copy link')).toBeDisabled();
  await page.getByLabel('Include Luggage tracker').check();
  await page.getByLabel('Blue').click();
  await page.getByText('Copy link').click();
  const url = await page.getByLabel('Copy this pack link').inputValue();
  expect(new URL(url).hash).toBe('#4878f4/' + second._id);
  const recipient = await browser.newPage({ viewport: { width: 320, height: 750 } });
  try {
    await library(recipient, [first, second]);
    await recipient.goto(url);
    await expect(recipient.locator('.caption')).toHaveText(second.title);
    await expect(recipient.getByLabel('Accent hex code')).toHaveValue('#4878f4');
    await expect(recipient.getByRole('link', { name: /Saved 0/ })).toBeVisible();
    await recipient.getByText('Save selection').click();
    await expect(recipient.getByRole('link', { name: /Saved 1/ })).toBeVisible();
    expect(await recipient.locator('html').evaluate(el => el.scrollWidth)).toBe(320);
  } finally { await recipient.close(); }
});

test('reject malformed links and handle unavailable artwork in a multi-page selection', async ({ page }) => {
  const records = Array.from({ length: 25 }, (_, i) => ({
    ...first, _id: String(i).padStart(24, '0'), title: 'Document ' + i,
  }));
  await library(page, records);
  await page.goto('/packs/shared#ffffff/bad');
  await expect(page.getByText('Incomplete pack link')).toBeVisible();
  const ids = [second._id, ...records.map(item => item._id).reverse()];
  await page.goto('/packs/shared#ffffff/' + ids.join(','));
  await expect(page.getByText('1 illustration is no longer available.')).toBeVisible();
  await expect(page.locator('article')).toHaveCount(25);
  await expect(page.locator('.caption').first()).toHaveText('Document 24');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow');
});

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
  await page.route('**/svgs/packs', route => route.fulfill({
    json: { groups: [{ slug: 'travel', items: records }], artwork: records.slice(0, 3) },
  }));
  await page.route(pattern, route => {
    const params = new URL(route.request().url()).searchParams;
    const keys = params.get('keys')?.split(',');
    const ids = params.get('ids')?.split(',');
    const items = records.filter(item => (!keys || keys.includes(item.key)) && (!ids || ids.includes(item._id)));
    return route.fulfill({ json: { items, total: items.length, topics: [] } });
  });
}

test('create a pack from an empty browser across pages and filters, then arrange it', async ({ page }) => {
  const records = Array.from({ length: 25 }, (_, i) => ({
    ...first, _id: String(i).padStart(24, '0'), title: 'Lesson ' + i, key: 'lesson-' + i,
    category: i === 24 ? 'Accounts' : 'Devices',
  }));
  await page.route(pattern, route => {
    const params = new URL(route.request().url()).searchParams;
    const filtered = records.filter(item => (!params.get('category') || item.category === params.get('category')) &&
      item.title.includes(params.get('q') || ''));
    const offset = (Number(params.get('page')) - 1) * 24;
    return route.fulfill({ json: { items: filtered.slice(offset, offset + 24), total: filtered.length, topics: ['Accounts', 'Devices'] } });
  });
  await page.goto('/packs/new');
  await page.getByLabel('Pick Lesson 0', { exact: true }).click();
  await page.getByLabel('Next library page').click();
  await page.getByLabel('Pick Lesson 24').click();
  await page.getByLabel('Search library').fill('absent');
  await expect(page.getByText('No matching illustrations')).toBeVisible();
  await page.getByText('Clear filters').click();
  await page.getByLabel('Library topic').selectOption('Accounts');
  await expect(page.getByLabel('Pick Lesson 24')).toHaveAttribute('aria-pressed', 'true');
  await page.getByText('Add to pack').click();
  await expect(page.locator('.caption')).toHaveText(['Lesson 0', 'Lesson 24']);
  await page.getByRole('button', { name: 'Arrange' }).click();
  await page.getByRole('listitem').first().press('ArrowDown');
  await page.getByText('Apply order').click();
  await expect(page.locator('.caption')).toHaveText(['Lesson 24', 'Lesson 0']);
  const pending = page.waitForEvent('download');
  await page.getByText('Download ZIP').click();
  const files = unzipSync(await readFile(await (await pending).path()));
  expect(Object.keys(files)).toEqual(['lesson-24.svg', 'lesson-0.svg', 'credits.txt']);
  await page.getByText('Add artwork').click();
  await expect(page.getByLabel('Pick Lesson 0', { exact: true })).toBeDisabled();
  await page.getByLabel('Pick Lesson 2', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.caption')).toHaveText(['Lesson 24', 'Lesson 0']);
  await expect(page.getByRole('link', { name: /Saved 0/ })).toBeVisible();
});

test('print sheets paginate the selection, retain credits and skip preview-only artwork', async ({ page }) => {
  const records = Array.from({ length: 9 }, (_, i) => ({
    ...first, _id: String(i).padStart(24, '0'), title: 'Card ' + i, exportable: i !== 1,
  }));
  await library(page, records);
  await page.goto('/packs/shared#4878f4/' + records.map(item => item._id).join(','));
  await page.getByLabel('Include Card 0').uncheck();
  await page.getByText('Print sheet').click();
  await page.getByLabel('Sheet title').fill('Study guide');
  await expect(page.locator('.sheet')).toHaveCount(2);
  await expect(page.locator('.sheet h2')).toHaveText(['Study guide', 'Study guide']);
  await expect(page.locator('figure')).toHaveCount(7);
  await expect(page.locator('figcaption').first()).toContainText('Card 2');
  await expect(page.locator('figcaption').first()).toContainText('Studio · Test license');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('banner', { includeHidden: true })).toBeHidden();
  const pdf = await page.pdf({ format: 'A4' });
  expect(pdf.toString('latin1').match(/\/Type \/Page\b/g)).toHaveLength(2);
  await page.emulateMedia({ media: 'screen' });
  await page.getByText('Back to pack').click();
  await expect(page.getByLabel('Include Card 0')).not.toBeChecked();
});

test('browse a curated pack and download just the chosen artwork with its credit', async ({ page }) => {
  await library(page, [second, first]);
  await page.goto('/packs');
  const query = page.getByLabel('Search packs');
  await query.fill('unrelated');
  await expect(page.getByText('No matching packs')).toBeVisible();
  await query.fill('tracker');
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
  await page.getByRole('button', { name: 'Blue', exact: true }).click();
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
    await recipient.getByRole('button', { name: 'Bookmark', exact: true }).click();
    await expect(recipient.getByRole('link', { name: /Saved 1/ })).toBeVisible();
    expect(await recipient.locator('html').evaluate(el => el.scrollWidth)).toBe(320);
  } finally { await recipient.close(); }
});

test('named packs retain selections and colors, can be renamed and leave bookmarks alone', async ({ page }) => {
  await library(page, [first, second]);
  await page.goto('/packs/travel');
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
  await page.getByLabel('Include Travel documents').uncheck();
  await page.getByLabel('Purple').click();
  await page.getByRole('button', { name: 'Save pack' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Pack name').fill('My slides');
  await dialog.getByRole('button', { name: 'Save pack' }).click();
  await expect(page).toHaveURL(/packs\/mine#/);
  await page.getByLabel('Orange').click();
  await page.reload();
  await expect(page.getByLabel('Accent hex code')).toHaveValue('#9765ed');
  await expect(page.locator('.caption')).toHaveText(second.title);
  await page.getByRole('button', { name: 'Show bookmarks' }).click();
  await page.getByLabel('Include Travel documents').check();
  await page.getByRole('button', { name: 'Update pack' }).click();
  await dialog.getByLabel('Pack name').fill('Conference');
  await dialog.getByRole('button', { name: 'Update pack' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Conference');
  await expect(page.locator('article')).toHaveCount(2);
  await page.getByRole('link', { name: 'My packs' }).click();
  await expect(page.getByRole('link', { name: /Conference/ })).toBeVisible();
  await page.getByLabel('Remove Conference').click();
  await page.getByText('Remove pack', { exact: true }).click();
  await expect(page.getByText('Keep a selection for later')).toBeVisible();
  await expect(page.getByRole('link', { name: /Saved 2/ })).toBeVisible();
});

test('cancelling PNG conversion stops the download and allows another export', async ({ page }) => {
  await library(page, [first, second]);
  await page.goto('/packs/travel');
  const downloads = [];
  page.on('download', event => downloads.push(event.suggestedFilename()));
  await page.evaluate(() => {
    const prototype = globalThis.HTMLCanvasElement.prototype;
    const original = prototype.toBlob;
    prototype.toBlob = function(callback) {
      prototype.toBlob = original;
      globalThis.resumeExport = () => original.call(this, callback);
    };
  });
  await page.getByLabel('ZIP export options').click();
  await page.getByText('Download PNG ZIP').click();
  await page.waitForFunction(() => !!globalThis.resumeExport);
  await page.getByText('Cancel export').click();
  await page.evaluate(() => globalThis.resumeExport());
  const quick = page.getByRole('button', { name: 'Download ZIP', exact: true });
  await expect(quick).toBeEnabled();
  expect(downloads).toEqual([]);
  const pending = page.waitForEvent('download');
  await quick.click();
  const files = unzipSync(await readFile(await (await pending).path()));
  expect(Object.keys(files)).toContain('travel-id.svg');
});

test('PNG packs use the custom size, background and selection for every file', async ({ page }) => {
  await library(page, [first, second]);
  await page.goto('/packs/travel');
  await page.getByLabel('ZIP export options').click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('PNG width').selectOption('custom');
  await modal.getByLabel('Width in pixels').fill('31');
  const download = modal.getByRole('button', { name: 'Download PNG ZIP' });
  await expect(download).toBeDisabled();
  await modal.getByLabel('Width in pixels').fill('256');
  await modal.getByLabel('Background').selectOption('#f9f1dc');
  const pending = page.waitForEvent('download');
  await download.click();
  const files = unzipSync(await readFile(await (await pending).path()));
  expect(Object.keys(files)).toEqual(['travel-id.png', 'bag-tracker.png', 'credits.txt']);
  for (const item of [first, second]) {
    const png = files[item.key + '.png'];
    const pixel = await page.evaluate(async bytes => {
      const img = await globalThis.createImageBitmap(new globalThis.Blob([bytes]));
      const ctx = globalThis.document.createElement('canvas').getContext('2d');
      ctx.drawImage(img, 0, 0);
      return [img.width, img.height, ...ctx.getImageData(0, 0, 1, 1).data];
    }, png);
    expect(pixel).toEqual([256, 256, 249, 241, 220, 255]);
  }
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
